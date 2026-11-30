import { randomUUID } from "node:crypto";
import { connect } from "node:tls";

type PsxlEmail = { to: string; subject: string; text: string; html: string };

function assertReply(reply: string, expected: number[]) {
  const match = reply.match(/^(\d{3})[ -]/m);
  const code = match ? Number(match[1]) : 0;
  if (!expected.includes(code)) throw new Error("Gmail SMTP rejected a command (code " + (code || "unknown") + ").");
}

function base64Lines(value: string) {
  return Buffer.from(value, "utf8").toString("base64").match(/.{1,76}/g)?.join("\r\n") ?? "";
}

export async function sendPsxlEmail({ to, subject, text, html }: PsxlEmail) {
  const username = process.env["GMAIL_USER"]?.trim() ?? "";
  const password = process.env["APP_PASSWORD"]?.replace(/\s/g, "") ?? "";
  if (!username || !password) throw new Error("Gmail SMTP is not configured. Set GMAIL_USER and APP_PASSWORD.");
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) throw new Error("A valid recipient email address is required.");
  if ([username, to, subject].some((value) => /[\r\n]/.test(value))) throw new Error("Invalid email header.");

  const socket = connect({ host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" });
  socket.setTimeout(20_000);
  socket.setEncoding("utf8");
  let buffered = "";

  const readReply = () => new Promise<string>((resolve, reject) => {
    const onData = (chunk: string) => {
      buffered += chunk;
      const lines = buffered.split(/\r?\n/);
      const finalLine = lines.findIndex((line) => /^\d{3} /.test(line));
      if (finalLine < 0) return;
      const reply = lines.slice(0, finalLine + 1).join("\n");
      buffered = lines.slice(finalLine + 1).join("\r\n");
      cleanup();
      resolve(reply);
    };
    const onError = (error: Error) => { cleanup(); reject(error); };
    const onClose = () => { cleanup(); reject(new Error("Gmail SMTP connection closed unexpectedly.")); };
    const onTimeout = () => { cleanup(); reject(new Error("Gmail SMTP connection timed out.")); };
    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("close", onClose);
      socket.off("timeout", onTimeout);
    };
    socket.on("data", onData);
    socket.once("error", onError);
    socket.once("close", onClose);
    socket.once("timeout", onTimeout);
    if (buffered) onData("");
  });

  const command = async (value: string, expected: number[]) => {
    const pending = readReply();
    socket.write(value + "\r\n");
    const reply = await pending;
    assertReply(reply, expected);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("error", reject);
    });
    assertReply(await readReply(), [220]);
    await command("EHLO psxl.live", [250]);
    const auth = Buffer.from("\0" + username + "\0" + password).toString("base64");
    await command("AUTH PLAIN " + auth, [235]);
    await command("MAIL FROM:<" + username + ">", [250]);
    await command("RCPT TO:<" + to + ">", [250, 251]);
    await command("DATA", [354]);

    const boundary = "psxl_" + randomUUID().replace(/-/g, "");
    const encodedSubject = "=?UTF-8?B?" + Buffer.from(subject, "utf8").toString("base64") + "?=";
    const message = [
      "From: PSXL <" + username + ">",
      "To: <" + to + ">",
      "Subject: " + encodedSubject,
      "Date: " + new Date().toUTCString(),
      "Message-ID: <" + randomUUID() + "@psxl.live>",
      "MIME-Version: 1.0",
      'Content-Type: multipart/alternative; boundary="' + boundary + '"',
      "",
      "--" + boundary,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(text),
      "--" + boundary,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(html),
      "--" + boundary + "--",
      "",
    ].join("\r\n").replace(/(^|\r\n)\./g, "$1..");

    const accepted = readReply();
    socket.write(message + "\r\n.\r\n");
    assertReply(await accepted, [250]);
    const quit = readReply();
    socket.write("QUIT\r\n");
    await quit.catch(() => "");
  } catch (error) {
    socket.destroy();
    throw error instanceof Error ? error : new Error("Gmail SMTP delivery failed.");
  } finally {
    if (!socket.destroyed) socket.end();
  }
}

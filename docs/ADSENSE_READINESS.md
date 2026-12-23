# AdSense readiness audit

Last reviewed: 23 December 2026

This document records the code-level AdSense readiness work completed for PSXL. Passing a code audit does not guarantee approval: Google reviews the live site and the publisher account separately.

## Official Google requirements and guidance

- [Make sure your site's pages are ready for AdSense](https://support.google.com/adsense/answer/7299563): publish original, useful, relevant content; provide clear navigation and a good user experience; do not rely on copied or scraped material.
- [AdSense Program policies](https://support.google.com/publisherpolicies/answer/48182): comply with publisher content policies, ad placement rules and site-behaviour requirements. Ads must not be placed on non-content pages or in ways that mislead users or interfere with navigation.
- [Understand Google Publisher Policies and Restrictions](https://support.google.com/adsense/answer/10008391): policy compliance applies to all content on pages monetised with Google ad code, including user-generated content, links and other ads.
- [AdSense site management](https://support.google.com/adsense/answer/12131223): add the site in AdSense, verify ownership and wait for the site review to reach Ready before serving ads.
- [Connect your site to AdSense](https://support.google.com/adsense/answer/7584263): use the publisher-provided code or another supported verification method.
- [Ads.txt guide](https://support.google.com/adsense/answer/12171612): ads.txt is recommended, though not mandatory; use the exact publisher record supplied by AdSense.
- [Google CMP requirements for publishers](https://support.google.com/adsense/answer/13554116): a Google-certified CMP integrated with the IAB TCF is required when serving personalised ads to users in the EEA, UK and Switzerland.
- [Set up and manage a CMP](https://support.google.com/adsense/answer/7670013): configure the consent message and choices in AdSense Privacy & messaging.

## Repository changes

- Added `public/ads.txt` with the publisher record matching the AdSense account identifier already present in the site source.
- Kept the AdSense account verification meta tag in the document head.
- Limited loading of the AdSense JavaScript to public informational/editorial routes. It is not loaded on authenticated workspace, sign-in, sign-up, password recovery or demo routes, where ads would be inappropriate.
- Expanded the Privacy Policy to explain account/workspace data, technical data, cookies, analytics, advertising, third-party service providers, user choices, retention and privacy requests.
- Expanded the Terms of Use to clarify that PSXL is a software and information service and not a broker or provider of investment, tax or legal advice.
- Reworked the About page to remove unverified staff and press claims and explain the product, its independence and the Journal's editorial approach.
- Corrected the footer contact details to match the public Contact page.

## Content and site review

The repository contains a public Journal with article detail pages, publication/update dates, authoring-desk attribution, source lists, article metadata and a generated sitemap/RSS feed. The article inventory was reviewed for basic completeness: each post has a title, excerpt, date metadata, author, body and source list. Word counts vary; Google does not publish a universal article word-count threshold. Content should remain genuinely useful, accurate, original and maintained, rather than being expanded merely to reach a target length.

The site also has public About, Contact, Help, How it Works, Privacy, Terms, Security, calculator and reconciliation-guide routes. The footer exposes product resources and policy links. Keep these destinations working and easy to find.

## Publisher-side steps still required

1. In AdSense, add `https://psxl.live` under **Sites** and complete any requested ownership verification. The code-level meta tag is present, but only the AdSense account can confirm verification.
2. Wait for Google's site review and confirm the site status is **Ready** before enabling ad serving. A deployment or an ads.txt file does not mean approval has been granted.
3. In AdSense **Privacy & messaging**, configure and publish an appropriate Google-certified CMP message for EEA, UK and Switzerland visitors before serving personalised ads there. This dashboard configuration cannot be completed by a repository change.
4. In AdSense, confirm that the publisher ID and ads.txt status match the account. Google notes that ads.txt status can take time to refresh.
5. Review actual ad formats and placements after approval. Do not place ads inside the authenticated product, beside controls, or where an ad could be mistaken for navigation, a download or product functionality.
6. Keep the privacy policy aligned with the services and advertising settings actually enabled. Update it if analytics, AI providers, cookies, ad partners or data handling change.
7. Continue reviewing every public article for original analysis, reliable primary sources, accurate dates and corrections. Remove or improve thin, inaccurate, duplicated or unsupported content; do not publish content simply to increase page count.

## Important limitation

This audit is a repository-level preparation, not a legal opinion or a prediction of Google's decision. AdSense approval is controlled by Google's live-site and account review. The publisher remains responsible for the accuracy of policy disclosures, consent configuration, content rights and ongoing compliance.

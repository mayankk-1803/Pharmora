# Pharmora landing website

## Public surface

The root page presents Pharmora as a pharmacy information service. Account registration, email verification, initial setup, address reservation and private administration are available. The feature grid and four-step guide distinguish those capabilities from proposed work. Retail and hospital comparisons, nine FAQs and the final invitation follow the interactive sample. No genuine business contact was configured, so there is no contact form or support address.

## Rendering and navigation

- apps/web/app/page.tsx composes the public sections as a server component. landing/content.ts contains product copy and Lucide icon references. public/pharmacy.svg is original vector artwork with intrinsic dimensions.
- landing/interactions.tsx supplies Marketing, Navigation, Brand, Action, Reveal and Questions. The public session check reuses same-origin cookie hints, refresh coordination and the verified profile. Only the destination enters the shared CTA context. The page never displays account names, contact details or private pharmacy records.
- Signed-out visitors use /login and /register. Pending owners resume /onboarding. Completed owners with one active authorized pharmacy open /[identifier]/admin. The dashboard label leads to the [owner dashboard](DASHBOARD.md). Multiple or zero choices lead to /account/security. Platform administrators use /super-admin. Nest authorizes protected requests independently.
- landing/style.css uses Clinical Premium tokens, local Plus Jakarta Sans, Inter, JetBrains Mono and Devanagari type. The navigation collapses below 1024px and the illustration moves below the headline. Feature cards stack at 670px. Motion handles viewport transitions and menu entry. CSS handles anchors, buttons, the floating cards and accordion transitions. Reduced motion disables CSS motion and Motion respects the device preference.
- landing/demo.tsx uses local React state for a responsive sample frame, four color choices and a text filter over three fictional stock entries. No inventory, license, theme or website API is called. Refreshing resets the sample. A future website builder, publishing, QR codes, translations, stock imports, installable mobile app and internal readiness tools require separate modules.

## Metadata

NEXT_PUBLIC_APP_URL supplies metadataBase. Rebuild after changing the origin. The root uses canonical and social metadata with an original 1200 × 630 asset at /share.png. The sitemap includes only /, /privacy and /terms. Both documents are preliminary and require business and legal review before deployment. Privacy and terms are reserved pharmacy slugs. Private routes use noindex metadata or response headers. No fictional site is published.

## Verification

Run the regression and build commands in [Onboarding](ONBOARDING.md). With both built servers running and the existing isolated Playwright setup installed, run the following from the repository root.

```powershell
pnpm --filter @pharmora/api exec node test/landing.browser.cjs
```

This opens fresh Chrome contexts at 1440, 390, 1024, 768 and 320 pixels. It checks headings, accessible names, images, anchors, keyboard navigation, menu dismissal, FAQ controls, device and color selection, medicine filtering, theme switching, reduced motion, overflow, links, response headers and console errors. Timing samples come from browser performance entries on loopback. Screenshots go to .turbo.

For signed-in checks, run the onboarding browser fixture with only the built web server and Redis running and port 3401 free. It starts Nest in test mode and verifies landing actions for pending, completed and platform administrator accounts. The fixture uses pharmora_test and local mail. Run these two browser scripts sequentially with the appropriate API running for each.

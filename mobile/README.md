# Futero for iPhone and Android

A native app (Capacitor 9) that shows the live website, plus what a website can't do: app icon, launch screen,
offline screen, the phone's share sheet, haptics, swipe back and Android's back button. A website update reaches the
apps at once. Only changes in this folder need a new store version.

- `site.json`: the website address the apps open. Set the final domain here **before** the first store version.
- `npm ci && npm run sync`: writes the settings and copies them into both projects (Node 24).
- `npm run icons`: draws all icons and launch pictures from one F.
- `android/`: open in Android Studio. `ios/App/App.xcodeproj`: open in Xcode 27.
- App ID in both stores: `com.futero.app`. It can never change after the first upload.
- The "Mobile apps" check on GitHub builds both and starts them on a phone in the cloud.

The website side is `src/lib/native.ts` and `src/components/NativeApp.tsx`.

Rules to keep:
- Digital things (gems, Futero Club, cup tickets) may only be sold through Apple's and Google's own payment inside the
  apps. Never show the website's checkout there.
- Never commit signing keys, `.p8` files or `google-services.json`.

/**
 * Legal texts for Futero. DRAFT (Dec 2026): to be reviewed by a Spanish lawyer before the
 * public beta. Items in [square brackets] must be filled in by the operator.
 */

export interface LegalSection {
  heading: string;
  body: (string | string[])[]; // a string is a paragraph, an array is a bullet list
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export const OPERATOR = {
  name: "[Full legal name of the operator]",
  taxId: "[NIF/NIE]",
  address: "[Street, number, postcode] Madrid, Spain",
  email: "[contact email]",
  privacyEmail: "[privacy email]",
};

export const LEGAL_DOCS: Record<string, LegalDoc> = {
  terms: {
    title: "Terms of Use",
    updated: "December 2026",
    intro:
      "These terms are the agreement between you and the operator of Futero named in the Legal notice. By creating an account or using Futero you accept them. Please read them; they are written to be understood.",
    sections: [
      {
        heading: "1. What Futero is",
        body: [
          "Futero is a social game for football fans. You predict real matches with virtual coins, challenge friends and compete on leaderboards.",
          "Futero is not gambling. Coins have no monetary value. They cannot be bought, sold, transferred for money, exchanged for prizes or cashed out, now or in the future. No real money is ever staked or won.",
        ],
      },
      {
        heading: "2. Who can use Futero",
        body: [
          [
            "You must be at least 18 years old.",
            "You may have only one account. Accounts are personal and may not be sold, shared or transferred.",
            "Futero is not available in countries where the law forbids it. You may not use it from those countries or hide your location to do so.",
          ],
          "We may close an account if we have good reason to believe the holder is under 18 or has given false details.",
        ],
      },
      {
        heading: "3. Coins",
        body: [
          "New players receive a welcome balance of coins. You can earn more by winning predictions, completing tasks, reaching levels and inviting friends who become active.",
          "Coins are a licence to use a game feature, not property. We may change how coins are earned or used, reset balances at the end of a season (as announced in the app), or remove coins obtained by error, bug or breach of these terms.",
          "When an account is closed, its coins end. They are never paid out.",
        ],
      },
      {
        heading: "4. Predictions and settlement",
        body: [
          "Odds are set by Futero and can change until your prediction is placed. The odds shown on your confirmed prediction are the ones that count.",
          "Predictions are settled from official results supplied by our data provider. During the beta, sample fixtures and results may be used and are marked as such.",
          "If a match is abandoned, postponed beyond 48 hours or its result is plainly wrong, the affected selection is void and its stake is returned. We may correct a settlement that was made on wrong data.",
          "Payouts are capped per prediction as shown in the bet slip. Cash out, where offered, is optional and its value is shown before you confirm.",
          "Friend challenges: both players stake the same coins; the winner takes both stakes, a draw removes both stakes, and a challenge not accepted before kick-off is returned.",
        ],
      },
      {
        heading: "5. Play responsibly",
        body: [
          "Futero is meant to be fun. Every account has a daily stake limit. If the game stops being fun, take a break or ask us to close your account.",
          "If you are worried about gambling with real money, free and confidential help is available, for example from FEJAR in Spain (900 200 225) or the BZgA in Germany (0800 1 37 27 00).",
        ],
      },
      {
        heading: "6. Fair play",
        body: [
          "You must not:",
          [
            "use more than one account, or create accounts to collect invite rewards or move coins;",
            "use bots, scripts or exploits, or attack or overload the service;",
            "post content that is illegal, hateful, harassing, sexual or that impersonates others;",
            "advertise real-money gambling or other services to players.",
          ],
          "If you break these rules we may remove coins, rewards or content, suspend or close the account. Where reasonable we will tell you why and give you a chance to respond.",
        ],
      },
      {
        heading: "7. Your content",
        body: [
          "You keep the rights to what you post (such as usernames, clan names and messages). You allow us to show it within Futero for as long as it is there. You must have the right to post it.",
        ],
      },
      {
        heading: "8. Our content",
        body: [
          "The Futero name, logo, design and software belong to the operator. Club and competition names are used only to identify real matches; Futero is not affiliated with or endorsed by any club, league or player.",
        ],
      },
      {
        heading: "9. Availability and changes",
        body: [
          "Futero is in beta. Features may change or be removed, and the service may be interrupted. We may change these terms; we will tell you in the app before important changes take effect. If you do not agree, you can close your account at any time.",
        ],
      },
      {
        heading: "10. Liability",
        body: [
          "The service is free. We are liable without limitation for intent, gross negligence and injury to life, body or health, and as required by consumer law. Otherwise we are not liable for lost coins, lost progress or interruptions, as coins have no monetary value.",
        ],
      },
      {
        heading: "11. Ending the agreement",
        body: [
          "You can delete your account at any time by emailing us. We may end this agreement with 30 days' notice, or immediately for a serious breach of these terms.",
        ],
      },
      {
        heading: "12. Law and disputes",
        body: [
          "These terms are governed by Spanish law. If you are a consumer living in another EU country, you also keep the protection of the mandatory laws of that country, and you may bring a claim in the courts where you live. Please contact us first; most issues can be solved quickly.",
        ],
      },
    ],
  },

  privacy: {
    title: "Privacy Policy",
    updated: "December 2026",
    intro:
      "This policy explains what personal data Futero collects, why, and the rights you have. We collect as little as we need to run the game.",
    sections: [
      {
        heading: "1. Who is responsible",
        body: [
          "The controller of your data is the operator named in the Legal notice. For any privacy question or request, email [privacy email].",
        ],
      },
      {
        heading: "2. What we collect and why",
        body: [
          [
            "Account data: email address, password (stored only as a secure hash), username, date of birth and, if you choose, your country. Purpose: to create and secure your account, check you are 18 or over, and show country leaderboards. Legal basis: performance of our contract with you (Art. 6(1)(b) GDPR) and our legal obligation to keep minors out (Art. 6(1)(c)).",
            "Game data: your coins, predictions, friend challenges, tasks, levels, invites and leaderboard positions. If you join through a friend's invite link, that friend sees your username and whether your first bet has finished. To stop invite rewards for second accounts, we compare the email addresses of the two accounts. Anyone with your invite link can see your username and player card. Purpose: to run the game. Legal basis: contract (Art. 6(1)(b)).",
            "Technical data: IP address, device and browser type, and security logs. Purpose: to keep the service secure and prevent abuse such as multiple accounts. Legal basis: our legitimate interest in a safe, fair game (Art. 6(1)(f)).",
            "Messages you send us. Purpose: to answer you. Legal basis: contract or legitimate interest.",
          ],
          "Your date of birth is never shown to other players. Your username, level, country, card and game results may be visible to other players as part of the game.",
        ],
      },
      {
        heading: "3. Cookies and local storage",
        body: [
          "We use only what is strictly necessary: a sign-in cookie that keeps you logged in, and local storage on your device for your bet slip and practice wallet. These need no consent. We do not use advertising or tracking cookies during the beta. If that changes, we will ask for your consent first.",
        ],
      },
      {
        heading: "4. Who processes your data for us",
        body: [
          [
            "Supabase (database and sign-in), servers in Frankfurt, Germany.",
            "Vercel (website hosting). Vercel Inc. is based in the USA; transfers are covered by the EU–US Data Privacy Framework and the EU Standard Contractual Clauses.",
            "An email provider to send sign-in and account emails.",
          ],
          "Each has a data processing agreement with us and may use your data only to provide its service. We do not sell your data or share it with advertisers.",
        ],
      },
      {
        heading: "5. How long we keep it",
        body: [
          "We keep your account and game data while your account exists. When you delete your account, we delete or anonymise it within 30 days, except data we must keep by law or to settle a dispute. Security logs are kept for up to 90 days. If someone tries to sign up under 18, we keep only a note on that device to stop repeated attempts.",
        ],
      },
      {
        heading: "6. Your rights",
        body: [
          "You can ask us to access, correct, delete or export your data, to restrict its use, or object to processing based on legitimate interest. Email [privacy email]; we answer within one month.",
          "You may also complain to a data protection authority, in Spain the Agencia Española de Protección de Datos (aepd.es), or the authority where you live.",
        ],
      },
      {
        heading: "7. Minors",
        body: [
          "Futero is only for adults. We do not knowingly collect data from anyone under 18. If we learn that a minor has an account, we close it and delete the data.",
        ],
      },
      {
        heading: "8. Security",
        body: [
          "Data is encrypted in transit, passwords are hashed, and access to the database is restricted. No system is perfectly secure; if a breach affects you, we will tell you as the law requires.",
        ],
      },
      {
        heading: "9. Changes",
        body: ["We will update this policy when our processing changes and tell you in the app about important changes."],
      },
    ],
  },

  imprint: {
    title: "Legal notice",
    updated: "December 2026",
    intro: "Information required by Spanish Law 34/2002 (LSSI-CE) and the EU Digital Services Act.",
    sections: [
      {
        heading: "Operator",
        body: [[`Name: ${OPERATOR.name}`, `NIF/NIE: ${OPERATOR.taxId}`, `Address: ${OPERATOR.address}`, `Email: ${OPERATOR.email}`]],
      },
      {
        heading: "Contact point",
        body: ["For users and authorities (Digital Services Act, Art. 11 and 12): [contact email]. We reply in English or Spanish."],
      },
      {
        heading: "About Futero",
        body: [
          "Futero is a free social prediction game with virtual coins that have no monetary value. It does not offer gambling and is not a gambling operator.",
          "Club, league and player names are used only to describe real matches. Futero is not affiliated with any of them.",
        ],
      },
      {
        heading: "Reporting content",
        body: ["To report illegal content or a user, email [contact email] with a link or the username and the reason. We review reports promptly and tell you what we decided."],
      },
    ],
  },
};

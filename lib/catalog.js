export const deepVestDeployment = {
  title: "I designed and built flagship tools that won major clients",
  detail: "As a forward-deployed engineer, I worked directly with advisors to ship features on tight deadlines.",
  performance: "I led optimization efforts, speeding up the app and saving DeepVest thousands of dollars in monthly costs while maintaining quality.",
};

export const workExperience = [
  {
    name: "DeepVest",
    role: "Head of Frontend",
    image: "/assets/images/deepvest.png",
    startDate: new Date("2025-04-01"),
    description:
      "As DeepVest’s founding frontend engineer, I designed and built the web workspace and native iOS app from scratch. I worked with advisors and quants to turn complex portfolio analysis into charts clients could understand.",
    results: [["~$1B", "Assets managed by advisors using DeepVest"]],
    impact: [
      `${deepVestDeployment.title}. ${deepVestDeployment.detail}`,
      "I proposed and led development of AdvisorLab’s PDF reporting tool. It became one of DeepVest’s most-used features.",
      "I worked with data science on interactive dashboards and wrote two white papers comparing how reliably different AI models handled financial analysis.",
      "I work across the full stack, from AI agents that fetch portfolio data to the charts advisors see.",
      deepVestDeployment.performance,
      "I helped set frontend security and performance practices. I also take part in hiring and technical decisions.",
      "The iOS app is in TestFlight ahead of public release.",
    ],
    link: "https://deepvest.ai",
  },
  {
    name: "Kora Labs",
    role: "Lead Frontend Developer",
    image: "/assets/images/adahandle.jpeg",
    startDate: new Date("2023-05-01"),
    endDate: new Date("2025-09-01"),
    description:
      "I led frontend development on handle.me so ADA Handle owners could mint, personalize, and edit their handles in one place.",
    results: [["200K+", "ADA Handle NFTs minted"]],
    impact: [
      "I built the handle editor and minting experience in partnership with the product designer.",
      "I connected wallets to the product and built the services behind those interactions.",
      "I tested onboarding and referral flows to help more people return.",
    ],
    link: "https://handle.me",
  },
  {
    name: "GRIFFIN Solutions Group",
    role: "React Native Developer",
    image: "/assets/images/griffin.jpeg",
    startDate: new Date("2022-12-01"),
    endDate: new Date("2023-07-01"),
    description:
      "Healthcare professionals needed to manage credentials and continuing education on the go. I led frontend development of a certification app with separate views for practitioners and administrators.",
    results: [["3", "Platforms across iOS, Android, and web"]],
    impact: [
      "I led the frontend of a medical certification app for practitioners and administrators on iOS, Android, and the web.",
      "I built shared components for those platforms and integrated secure sign-in and data access for each role.",
    ],
    link: "https://griffinsolutionsgroup.com",
  },
  {
    name: "Northrop Grumman",
    role: "Software Engineer Intern",
    image: "/assets/images/nglogo.jpeg",
    startDate: new Date("2019-05-01"),
    endDate: new Date("2020-07-01"),
    description:
      "I worked on defense applications where interruptions or incorrect data could disrupt the work of an entire team.",
    results: [["Secret", "Clearance held during internship", "shield"]],
    impact: [
      "I worked with senior engineers on keeping defense applications available and building tools to check data integrity.",
      "I held a Secret clearance during the internship.",
    ],
    link: "https://www.northropgrumman.com/",
  },
];

export const notesBotStats = { hours: "30K+", uptime: "99.9%" };
export const notesBotHosting = `I host NotesBot on an optimized server. It’s transcribed ${notesBotStats.hours} hours of Discord calls with ${notesBotStats.uptime} uptime.`;
export const notesBotAudio = "I built a custom audio processor to improve transcript accuracy and lower our cost per call. NotesBot has been profitable since day one.";

export const personalProjects = [
  {
    name: "NotesBot",
    vase: {
      src: "/assets/images/vases/notesbot.webp",
      alt: "A black-figure amphora shows a scribe recording a soldier’s words on a scroll.",
    },
    role: "Co-founder & Engineer",
    image: "/assets/images/notesbot.png",
    startDate: new Date("2024-10-01"),
    purpose: "Follow a Discord call live or catch up later",
    description:
      "I co-founded NotesBot so people could follow Discord calls with live captions and catch up afterward with a summary. I built the custom audio processing behind both.",
    results: [["~550", "Paying subscribers"], ["~$3.8K", "Monthly revenue"], ["60%+", "Margins"]],
    impact: [
      notesBotHosting,
      notesBotAudio,
      "I built our product analytics and use them alongside feedback from users to decide where to improve the experience.",
      "I also built subscription billing, onboarding and controls for recording several channels at once.",
    ],
    link: "https://www.notesbot.io/",
  },
  {
    name: "Collectibles AI",
    vase: {
      src: "/assets/images/vases/collectibles.webp",
      alt: "Two merchants appraise an owl medallion on a vase with curled handles.",
    },
    role: "Co-founder & Lead Developer",
    image: "/assets/images/collectibleslogowhite.png",
    startDate: new Date("2024-01-01"),
    purpose: "Identify and price a collectible",
    description:
      "Appraisers and dealers need to know what they’re looking at before they can put a price on it. I built a way to identify a collectible from an image and get a pricing recommendation based on live listings.",
    results: [["5K+", "Total users"], ["~400", "Paid users"]],
    impact: [
      "I co-founded Collectibles AI and built the image recognition and pricing workflows for appraisers and dealers.",
      "I connected identification to live marketplace data so dealers could assess an item in one place.",
    ],
    link: "https://collectiblesai.io",
  },
  {
    name: "SkyHarbor",
    vase: {
      src: "/assets/images/vases/skyharbor.webp",
      alt: "A Greek ship sails across the painted waves of a wide-rimmed vase.",
    },
    role: "Founder & Lead Frontend",
    image: "/assets/images/SHLogoFinalTS.png",
    startDate: new Date("2023-02-01"),
    endDate: new Date("2025-09-01"),
    purpose: "Trade collectibles during a drop",
    beforeAI: true,
    description:
      "I founded a marketplace where Cardano collectors could connect a wallet and trade NFTs, even during busy releases. I built the purchase flow and the infrastructure behind it.",
    results: [["$400K+", "Gross merchandise value"], ["20,000+", "Monthly active users"]],
    impact: [
      "I founded SkyHarbor and grew it to more than 20,000 monthly active users through community-led growth.",
      "I built wallet and contract interactions for high-volume drops. The marketplace handled thousands of transactions.",
    ],
    link: "https://skyharbor.io",
    github: "https://github.com/skyharbor-market/frontend-skyharbor-ts",
  },
  {
    name: "DuckPools",
    vase: {
      src: "/assets/images/vases/duckpools.webp",
      alt: "A black duck swims among lotus flowers on a terracotta water jar.",
    },
    role: "Lead Frontend Developer",
    image: "/assets/images/ducklogo.svg",
    startDate: new Date("2022-02-01"),
    purpose: "Track a lending portfolio",
    beforeAI: true,
    description:
      "I built the interface for a Cardano lending protocol so people could see their positions together and track changes as they happened.",
    results: [["Up to $500K", "Total value locked"], ["Thousands", "Transactions"]],
    impact: [
      "I led frontend development for DuckPools, a lending protocol that supported up to $500K in total value locked.",
      "I brought live lending data into a portfolio view and made it easier for the team to try new lending features.",
    ],
    link: "https://test.duckpools.io/",
  },
  {
    name: "Skedge",
    vase: {
      src: "/assets/images/vases/skedge.webp",
      alt: "A musician plays the lyre for a dancer beneath a dove on a slender amphora.",
    },
    role: "Co-founder & CTO",
    image: "/assets/images/skedgelogo.png",
    startDate: new Date("2019-07-01"),
    endDate: new Date("2020-10-01"),
    purpose: "Find something to do nearby",
    beforeAI: true,
    description:
      "Skedge was my first shot at a startup. I co-founded it during my junior year at Florida State University to help people find local events and restaurant deals. Typical first venture by a college student. I blame COVID for its failure!",
    results: [["2,000", "Monthly active users"], ["iOS + Android", "Mobile launch"]],
    impact: [
      "We reached 2,000 monthly active users in our first market with a local discovery app I co-founded.",
      "I built the live event feed and recommendations that helped people choose where to go.",
    ],
    link: "https://github.com/TanBeige/skedge-deals",
    github: "https://github.com/TanBeige/skedge-deals",
  },
];

export const catalog = [...workExperience, ...personalProjects];

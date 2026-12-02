// Built-in category catalog (docs/CATEGORIES_PLAN.md §3). Pure data — safe to
// import from client components. Seeding/upgrading lives in
// lib/categoryCatalogApply.ts (server-only, touches the DB).
//
// `key`s are stable identifiers stored on Category.templateKey: never rename or
// reuse one, or already-seeded users get a duplicate on the next catalog run.
// Display names can change freely.

// Bump when the catalog gains entries existing users should receive. Users
// without `categoryCatalogVersion` are on 1 — the original Food/Travel/
// Investments/Extras set.
export const CATEGORY_CATALOG_VERSION = 2;

export interface CatalogSubcategory {
  key: string;
  name: string;
  merchants: string[];
}

export interface CatalogGroup {
  key: string;
  name: string;
  icon: string;
  color: string;
  // Existing top-level category names that should be adopted as this group
  // instead of creating a duplicate (compared case-insensitively).
  aliases: string[];
  subcategories: CatalogSubcategory[];
}

export const CATEGORY_CATALOG: CatalogGroup[] = [
  {
    key: "food",
    name: "Food & Dining",
    icon: "🍔",
    color: "#F97316",
    aliases: ["Food", "Food & Dining", "Dining"],
    subcategories: [
      { key: "food.delivery", name: "Food Delivery", merchants: ["Swiggy", "Zomato", "EatSure"] },
      { key: "food.restaurants", name: "Restaurants & Cafés", merchants: ["Starbucks", "McDonald's", "Domino's", "KFC", "Burger King"] },
      { key: "food.snacks", name: "Tea & Snacks", merchants: ["Chaayos", "Third Wave Coffee"] },
      { key: "food.canteen", name: "Office/College Canteen", merchants: [] },
    ],
  },
  {
    key: "groceries",
    name: "Groceries",
    icon: "🛒",
    color: "#84CC16",
    aliases: ["Groceries", "Grocery"],
    subcategories: [
      { key: "groceries.quick", name: "Quick Commerce", merchants: ["Blinkit", "Zepto", "Swiggy Instamart", "Flipkart Minutes", "BigBasket Now"] },
      { key: "groceries.monthly", name: "Monthly Groceries", merchants: ["BigBasket", "DMart", "JioMart", "Amazon Fresh", "Reliance Smart"] },
      { key: "groceries.produce", name: "Fruits & Vegetables", merchants: [] },
      { key: "groceries.dairy", name: "Milk & Dairy", merchants: ["Country Delight", "Amul"] },
    ],
  },
  {
    key: "shopping",
    name: "Shopping",
    icon: "🛍️",
    color: "#EC4899",
    aliases: ["Shopping"],
    subcategories: [
      { key: "shopping.online", name: "Online Shopping", merchants: ["Amazon", "Flipkart", "Meesho"] },
      { key: "shopping.clothing", name: "Clothing & Footwear", merchants: ["Myntra", "Ajio", "Zudio", "Westside"] },
      { key: "shopping.electronics", name: "Electronics & Gadgets", merchants: ["Croma", "Reliance Digital", "Apple"] },
      { key: "shopping.home", name: "Home & Kitchen", merchants: ["IKEA", "Pepperfry", "Urban Ladder"] },
      { key: "shopping.beauty", name: "Beauty & Personal Care", merchants: ["Nykaa", "Purplle"] },
    ],
  },
  {
    key: "transport",
    name: "Transport",
    icon: "🚕",
    color: "#EAB308",
    aliases: ["Transport", "Transportation", "Commute"],
    subcategories: [
      { key: "transport.cab", name: "Cab & Auto", merchants: ["Uber", "Ola", "Rapido", "Namma Yatri", "BluSmart"] },
      { key: "transport.fuel", name: "Fuel", merchants: ["Indian Oil", "HP", "Bharat Petroleum", "Shell"] },
      { key: "transport.public", name: "Metro / Bus / Local Train", merchants: [] },
      { key: "transport.tolls", name: "Parking & Tolls", merchants: ["FASTag"] },
      { key: "transport.service", name: "Vehicle Service", merchants: [] },
    ],
  },
  {
    key: "travel",
    name: "Travel",
    icon: "✈️",
    color: "#3B82F6",
    aliases: ["Travel", "Trips"],
    subcategories: [
      { key: "travel.flights", name: "Flights", merchants: ["IndiGo", "Air India", "Akasa Air", "MakeMyTrip", "Cleartrip"] },
      { key: "travel.trains", name: "Trains", merchants: ["IRCTC", "ConfirmTkt"] },
      { key: "travel.bus", name: "Bus", merchants: ["redBus", "AbhiBus"] },
      { key: "travel.stays", name: "Hotels & Stays", merchants: ["MakeMyTrip", "Goibibo", "Airbnb", "OYO", "Booking.com"] },
      { key: "travel.activities", name: "Trips & Activities", merchants: [] },
    ],
  },
  {
    key: "bills",
    name: "Bills & Utilities",
    icon: "💡",
    color: "#06B6D4",
    aliases: ["Bills", "Bills & Utilities", "Utilities"],
    subcategories: [
      { key: "bills.electricity", name: "Electricity", merchants: [] },
      { key: "bills.mobile", name: "Mobile Recharge", merchants: ["Jio", "Airtel", "Vi", "BSNL"] },
      { key: "bills.broadband", name: "Broadband / Wi-Fi", merchants: ["JioFiber", "Airtel Xstream", "ACT Fibernet"] },
      { key: "bills.gas", name: "Gas (LPG/PNG)", merchants: ["Indane", "HP Gas", "Bharat Gas"] },
      { key: "bills.water", name: "Water", merchants: [] },
      { key: "bills.dth", name: "DTH", merchants: ["Tata Play", "Airtel Digital TV", "Dish TV"] },
    ],
  },
  {
    key: "subscriptions",
    name: "Subscriptions",
    icon: "📺",
    color: "#EF4444",
    aliases: ["Subscriptions", "Subscription"],
    subcategories: [
      { key: "subscriptions.video", name: "Video Streaming", merchants: ["Netflix", "Prime Video", "JioHotstar", "SonyLIV", "Zee5"] },
      { key: "subscriptions.music", name: "Music", merchants: ["Spotify", "YouTube Music", "Apple Music", "JioSaavn"] },
      { key: "subscriptions.youtube", name: "YouTube Premium", merchants: ["YouTube Premium"] },
      { key: "subscriptions.software", name: "Cloud & Software", merchants: ["Google One", "iCloud", "Microsoft 365", "ChatGPT", "Claude"] },
      { key: "subscriptions.memberships", name: "Memberships", merchants: ["Amazon Prime", "Swiggy One", "Zomato Gold", "Flipkart Plus"] },
    ],
  },
  {
    key: "housing",
    name: "Housing",
    icon: "🏠",
    color: "#78716C",
    aliases: ["Housing", "Home"],
    subcategories: [
      { key: "housing.rent", name: "Rent", merchants: ["NoBroker"] },
      { key: "housing.maintenance", name: "Society Maintenance", merchants: ["MyGate", "NoBrokerHood"] },
      { key: "housing.repairs", name: "Repairs", merchants: ["Urban Company"] },
      { key: "housing.help", name: "House Help", merchants: [] },
    ],
  },
  {
    key: "health",
    name: "Health & Fitness",
    icon: "💊",
    color: "#14B8A6",
    aliases: ["Health", "Health & Fitness", "Medical"],
    subcategories: [
      { key: "health.doctor", name: "Doctor", merchants: ["Practo"] },
      { key: "health.medicines", name: "Medicines", merchants: ["Tata 1mg", "PharmEasy", "Apollo 24/7", "Netmeds"] },
      { key: "health.labs", name: "Lab Tests", merchants: ["Healthians", "Thyrocare"] },
      { key: "health.fitness", name: "Gym & Fitness", merchants: ["cult.fit"] },
      { key: "health.insurance", name: "Health Insurance", merchants: [] },
    ],
  },
  {
    key: "education",
    name: "Education",
    icon: "📚",
    color: "#6366F1",
    aliases: ["Education"],
    subcategories: [
      { key: "education.courses", name: "Courses", merchants: ["Udemy", "Coursera", "Unacademy", "Physics Wallah"] },
      { key: "education.books", name: "Books", merchants: ["Kindle", "Amazon"] },
      { key: "education.fees", name: "School/College Fees", merchants: [] },
      { key: "education.exams", name: "Exam Fees", merchants: [] },
    ],
  },
  {
    key: "entertainment",
    name: "Entertainment",
    icon: "🎬",
    color: "#A855F7",
    aliases: ["Entertainment", "Leisure"],
    subcategories: [
      { key: "entertainment.movies", name: "Movies & Events", merchants: ["BookMyShow", "District", "PVR INOX"] },
      { key: "entertainment.outings", name: "Outings", merchants: [] },
      { key: "entertainment.gaming", name: "Gaming", merchants: ["Steam", "PlayStation Store"] },
      { key: "entertainment.hobbies", name: "Hobbies", merchants: [] },
    ],
  },
  {
    key: "investments",
    name: "Investments & Savings",
    icon: "📈",
    color: "#10B981",
    aliases: ["Investments", "Investment", "Investments & Savings", "Savings"],
    subcategories: [
      { key: "investments.sip", name: "SIP / Mutual Funds", merchants: ["Groww", "Zerodha Coin", "Kuvera", "Paytm Money"] },
      { key: "investments.stocks", name: "Stocks", merchants: ["Zerodha", "Groww", "Upstox", "Angel One"] },
      { key: "investments.deposits", name: "FD / RD", merchants: [] },
      { key: "investments.retirement", name: "PPF / NPS", merchants: [] },
      { key: "investments.gold", name: "Gold", merchants: [] },
      { key: "investments.life", name: "Life Insurance", merchants: ["LIC"] },
    ],
  },
  {
    key: "emis",
    name: "EMIs & Loans",
    icon: "🏦",
    color: "#F59E0B",
    aliases: ["EMI", "EMIs", "EMIs & Loans", "Loans"],
    subcategories: [
      { key: "emis.home", name: "Home Loan", merchants: [] },
      { key: "emis.vehicle", name: "Vehicle Loan", merchants: [] },
      { key: "emis.personal", name: "Personal Loan", merchants: [] },
      { key: "emis.nocost", name: "No-cost EMI", merchants: [] },
    ],
  },
  {
    key: "family",
    name: "Family & Personal",
    icon: "🎁",
    color: "#F43F5E",
    aliases: ["Family", "Personal", "Family & Personal"],
    subcategories: [
      { key: "family.gifts", name: "Gifts", merchants: [] },
      { key: "family.donations", name: "Donations", merchants: [] },
      { key: "family.parents", name: "Parents / Family", merchants: [] },
      { key: "family.pets", name: "Pets", merchants: ["Supertails", "Heads Up For Tails"] },
      { key: "family.grooming", name: "Salon & Grooming", merchants: ["Urban Company"] },
    ],
  },
  {
    key: "others",
    name: "Others",
    icon: "📦",
    color: "#8B5CF6",
    aliases: ["Extras", "Others", "Other", "Misc", "Miscellaneous"],
    subcategories: [
      { key: "others.misc", name: "Miscellaneous", merchants: [] },
      { key: "others.fees", name: "Bank Fees & Charges", merchants: [] },
      { key: "others.cash", name: "Cash Withdrawal", merchants: [] },
    ],
  },
];

// Case/whitespace-insensitive comparison key for category names.
export function normalizeCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

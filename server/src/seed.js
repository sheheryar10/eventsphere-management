import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import Expo from "./models/Expo.js";
import Booth from "./models/Booth.js";
import ExhibitorApplication from "./models/ExhibitorApplication.js";
import Session from "./models/Session.js";
import Registration from "./models/Registration.js";
import Bookmark from "./models/Bookmark.js";
import Message from "./models/Message.js";
import Feedback from "./models/Feedback.js";
import Notification from "./models/Notification.js";
import BoothView from "./models/BoothView.js";

const day = (offset, h = 9, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d;
};
const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);

const backdate = async (doc, date) => {
  doc.createdAt = date;
  doc.updatedAt = date;
  await doc.save({ timestamps: false });
};

const makeBooths = async (expo, rows, cols, hall, price, size, prefix) => {
  const docs = [];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      n++;
      docs.push({
        expo: expo._id,
        number: `${prefix}-${String(n).padStart(2, "0")}`,
        hall,
        size,
        price,
        x: c,
        y: r,
      });
    }
  }
  const booths = await Booth.insertMany(docs);
  return new Map(booths.map((b) => [b.number, b]));
};

const mkUser = async (data, { createdDaysAgo, lastLoginHoursAgo }) => {
  const user = await User.create(data);
  const created = hoursAgo(createdDaysAgo * 24 + 2);
  // Raw driver update: Mongoose treats createdAt as immutable and would drop it.
  await User.collection.updateOne(
    { _id: user._id },
    {
      $set: {
        isVerified: true,
        verifiedAt: new Date(created.getTime() + 28 * 60 * 1000),
        lastLoginAt: lastLoginHoursAgo === null ? null : hoursAgo(lastLoginHoursAgo),
        createdAt: created,
        updatedAt: created,
      },
    }
  );
  return user;
};

const run = async () => {
  await connectDB();

  // Also remove any files previously uploaded to GridFS (production uploads).
  const existingCollections = (
    await mongoose.connection.db.listCollections().toArray()
  ).map((c) => c.name);
  const gridCleanup = ["uploads.files", "uploads.chunks"]
    .filter((name) => existingCollections.includes(name))
    .map((name) => mongoose.connection.db.collection(name).deleteMany({}));

  await Promise.all([
    User.deleteMany({}),
    Expo.deleteMany({}),
    Booth.deleteMany({}),
    ExhibitorApplication.deleteMany({}),
    Session.deleteMany({}),
    Registration.deleteMany({}),
    Bookmark.deleteMany({}),
    Message.deleteMany({}),
    Feedback.deleteMany({}),
    Notification.deleteMany({}),
    BoothView.deleteMany({}),
    ...gridCleanup,
  ]);

  // ------------------------------------------------------------------ Users
  // One organizer account. Everything else below is a normal, verified
  // attendee or exhibitor account with realistic details.
  const admin = await mkUser(
    {
      name: "Ayesha Khan",
      email: "admin@eventsphere.com",
      password: "Admin@123",
      role: "admin",
      phone: "+92 300 8451276",
    },
    { createdDaysAgo: 180, lastLoginHoursAgo: 1 }
  );

  const optix = await mkUser(
    {
      name: "Asad Mehmood",
      email: "asad@optixtech.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 321 4589031",
      company: {
        name: "Optix Technologies",
        category: "Technology",
        description:
          "We build battery-powered tracking devices and LoRa gateways for warehouses, cold-chain fleets and factory floors. Hardware is assembled in Lahore.",
        website: "https://optixtech.pk",
        products: ["Asset tracking tags", "LoRa gateways", "Cold-chain sensors"],
        staff: [
          { name: "Asad Mehmood", role: "Founder" },
          { name: "Naveed Anwar", role: "Hardware Lead" },
        ],
      },
    },
    { createdDaysAgo: 110, lastLoginHoursAgo: 3 }
  );

  const medixa = await mkUser(
    {
      name: "Dr. Hira Shaikh",
      email: "hira@medixa.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 333 2917460",
      company: {
        name: "Medixa Diagnostics",
        category: "Healthcare",
        description:
          "Medixa makes low-cost diagnostic strips and a small ECG reader for rural clinics. We are currently running pilots with three clinics in interior Sindh.",
        website: "https://medixa.pk",
        products: ["HbA1c test strips", "Portable ECG", "Clinic dashboard"],
        staff: [
          { name: "Dr. Hira Shaikh", role: "Founder" },
          { name: "Owais Rehman", role: "Product Lead" },
        ],
      },
    },
    { createdDaysAgo: 95, lastLoginHoursAgo: 20 }
  );

  const zaiqa = await mkUser(
    {
      name: "Usman Tariq",
      email: "usman@zaiqafoods.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 301 7763408",
      company: {
        name: "Zaiqa Foods",
        category: "Food & Agriculture",
        description:
          "Zaiqa Foods started in a Multan kitchen in 2022. We now sell packaged snacks and ready-to-cook kits in 60 stores across Punjab.",
        website: "https://zaiqafoods.pk",
        products: ["Dry-fruit energy bars", "Ready-to-cook daal kits", "Pickles"],
        staff: [
          { name: "Usman Tariq", role: "Director" },
          { name: "Saima Usman", role: "Quality Control" },
        ],
      },
    },
    { createdDaysAgo: 140, lastLoginHoursAgo: 6 }
  );

  const verde = await mkUser(
    {
      name: "Maryam Javed",
      email: "maryam@verdefarms.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 345 1182904",
      company: {
        name: "Verde Farms",
        category: "Food & Agriculture",
        description:
          "We grow leafy greens without soil on a small rooftop farm in Lahore and sell starter kits to home growers.",
        website: "https://verdefarms.pk",
        products: ["Hydroponic lettuce", "Microgreens", "Greenhouse starter kits"],
        staff: [
          { name: "Maryam Javed", role: "Co-founder" },
          { name: "Ali Hamza", role: "Grower" },
        ],
      },
    },
    { createdDaysAgo: 80, lastLoginHoursAgo: 26 }
  );

  const skillbridge = await mkUser(
    {
      name: "Kamran Qureshi",
      email: "kamran@skillbridge.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 322 6401957",
      company: {
        name: "SkillBridge",
        category: "Education",
        description:
          "SkillBridge runs short evening courses in Rawalpindi for people switching careers. Around 300 students have finished our web development track so far.",
        website: "https://skillbridge.pk",
        products: ["Evening web development course", "Freelancing bootcamp", "Corporate Excel training"],
        staff: [
          { name: "Kamran Qureshi", role: "Director" },
          { name: "Huma Naeem", role: "Instructor" },
        ],
      },
    },
    { createdDaysAgo: 70, lastLoginHoursAgo: 4 }
  );

  const kaya = await mkUser(
    {
      name: "Faisal Naveed",
      email: "faisal@kayabuild.pk",
      password: "Exhibitor@123",
      role: "exhibitor",
      phone: "+92 300 7712946",
      company: {
        name: "Kaya Build Studio",
        category: "Manufacturing",
        description:
          "A small carpentry workshop in Karachi making modular desks and display counters from reclaimed wood. Most of our work is for shops and small offices.",
        website: "https://kayabuild.pk",
        products: ["Modular display counters", "Recycled-wood shelving", "Custom desks"],
        staff: [
          { name: "Faisal Naveed", role: "Owner" },
          { name: "Sohail Abbas", role: "Workshop Supervisor" },
        ],
      },
    },
    { createdDaysAgo: 60, lastLoginHoursAgo: 2 }
  );

  const areeba = await mkUser(
    {
      name: "Areeba Nadeem",
      email: "areeba.nadeem@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 300 2239784",
    },
    { createdDaysAgo: 55, lastLoginHoursAgo: 4 }
  );
  const danish = await mkUser(
    {
      name: "Danish Iqbal",
      email: "danish.iqbal92@outlook.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 312 5560847",
    },
    { createdDaysAgo: 42, lastLoginHoursAgo: 16 }
  );
  const zoya = await mkUser(
    {
      name: "Zoya Zahid",
      email: "zoya.zahid@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 331 4490216",
    },
    { createdDaysAgo: 38, lastLoginHoursAgo: 18 }
  );
  const sameer = await mkUser(
    {
      name: "Sameer Abbasi",
      email: "sameer.abbasi@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 302 8715630",
    },
    { createdDaysAgo: 31, lastLoginHoursAgo: 22 }
  );
  const anum = await mkUser(
    {
      name: "Anum Farooq",
      email: "anum.farooq@hotmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 321 6752093",
    },
    { createdDaysAgo: 27, lastLoginHoursAgo: 12 }
  );
  const taimoor = await mkUser(
    {
      name: "Taimoor Sheikh",
      email: "taimoor.sheikh@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 333 9204715",
    },
    { createdDaysAgo: 24, lastLoginHoursAgo: 30 }
  );
  const rabia = await mkUser(
    {
      name: "Rabia Aslam",
      email: "rabia.aslam88@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 345 6038812",
    },
    { createdDaysAgo: 21, lastLoginHoursAgo: 8 }
  );
  const junaid = await mkUser(
    {
      name: "Junaid Akhtar",
      email: "junaid.akhtar@outlook.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 311 2347609",
    },
    { createdDaysAgo: 18, lastLoginHoursAgo: 48 }
  );
  const nimra = await mkUser(
    {
      name: "Nimra Yousaf",
      email: "nimra.yousaf@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 322 8901534",
    },
    { createdDaysAgo: 16, lastLoginHoursAgo: 6 }
  );
  const shayan = await mkUser(
    {
      name: "Shayan Malik",
      email: "shayan.malik@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 304 7123958",
    },
    { createdDaysAgo: 14, lastLoginHoursAgo: 26 }
  );
  const mehwish = await mkUser(
    {
      name: "Mehwish Qadir",
      email: "mehwish.qadir@yahoo.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 336 5284170",
    },
    { createdDaysAgo: 12, lastLoginHoursAgo: null }
  );
  const hassan = await mkUser(
    {
      name: "Hassan Raza",
      email: "hassan.raza21@gmail.com",
      password: "Attendee@123",
      role: "attendee",
      phone: "+92 301 9642735",
    },
    { createdDaysAgo: 9, lastLoginHoursAgo: 41 }
  );

  // ------------------------------------------------------------------ Expos
  const expo1 = await Expo.create({
    title: "TechFest Karachi",
    description:
      "A three-day tech show for software teams, hardware makers and early-stage startups. Walk the floor to try products, sit in on practical talks and meet the people building them. Two stages and a dedicated hardware demo area.",
    theme: "Software, hardware & startups",
    location: "Expo Centre, Karachi",
    startDate: day(14, 9),
    endDate: day(16, 18),
    status: "published",
    coverImage: "/images/banner-tech.jpg",
    organizer: admin._id,
  });

  const expo2 = await Expo.create({
    title: "Lahore Health & Care Expo",
    description:
      "A two-day gathering for hospital administrators, clinic owners, doctors and health-tech teams. This year's focus is affordable diagnostics, remote care and the small tools that make a clinic run smoother.",
    theme: "Healthcare & diagnostics",
    location: "Expo Centre, Lahore",
    startDate: day(28, 9),
    endDate: day(29, 18),
    status: "published",
    coverImage: "/images/banner-health.jpg",
    organizer: admin._id,
  });

  const expo3 = await Expo.create({
    title: "AgriFresh Expo",
    description:
      "A working expo for farmers, food processors, cold-chain operators and agri-tech startups. See new greenhouse setups, packaging ideas and farm-to-shop logistics in one hall.",
    theme: "Farming, food & supply chain",
    location: "Jinnah Convention Centre, Islamabad",
    startDate: day(-6, 9),
    endDate: day(-4, 18),
    status: "completed",
    coverImage: "/images/banner-food.jpg",
    organizer: admin._id,
  });

  const expo4 = await Expo.create({
    title: "Auto & Mobility Expo",
    description:
      "Auto parts, workshop equipment, electric bikes and fleet tech. Meet suppliers, compare products and sit in on practical sessions about servicing, charging and running a workshop.",
    theme: "Auto parts & mobility",
    location: "Expo Centre, Karachi",
    startDate: day(38, 9),
    endDate: day(40, 18),
    status: "published",
    coverImage: "/images/banner-celebrate.jpg",
    organizer: admin._id,
  });

  const expo5 = await Expo.create({
    title: "Startup Chowk",
    description:
      "A two-day meetup for early-stage founders, angel investors and mentors. Pitch rooms, 1-on-1 office hours and an evening networking session. Agenda is still being finalised.",
    theme: "Startups & early-stage funding",
    location: "Arfa Software Technology Park, Lahore",
    startDate: day(52, 9),
    endDate: day(53, 18),
    status: "draft",
    coverImage: "/images/banner-startup.jpg",
    organizer: admin._id,
  });

  // ------------------------------------------------------------------ Booths
  const booths1 = await makeBooths(expo1, 3, 4, "Hall A", 45000, "medium", "A");
  const booths2 = await makeBooths(expo2, 3, 4, "Hall B", 40000, "medium", "B");
  const booths3 = await makeBooths(expo3, 2, 3, "Hall A", 28000, "small", "A");
  const booths4 = await makeBooths(expo4, 3, 3, "Hall C", 35000, "small", "C");
  await makeBooths(expo5, 2, 3, "Hall A", 30000, "small", "A");

  await Booth.updateOne(
    { _id: booths1.get("A-01")._id },
    {
      $set: {
        description:
          "Two cold-chain sensors and a LoRa gateway running live, plus a dashboard showing a fridge in Lahore. Ask us about the six-month battery test.",
        products: ["Asset tracking tags", "LoRa gateways", "Cold-chain sensors"],
        staff: [
          { name: "Asad Mehmood", role: "Founder" },
          { name: "Naveed Anwar", role: "Hardware Lead" },
        ],
      },
    }
  );
  await Booth.updateOne(
    { _id: booths4.get("C-01")._id },
    {
      $set: {
        description:
          "Fleet tracker for bikes and small vans. Bring your own vehicle details and we'll show you what the dashboard looks like with your routes.",
        products: ["Fleet tracker", "Fuel sensors"],
        staff: [
          { name: "Asad Mehmood", role: "Founder" },
          { name: "Sana Butt", role: "Sales" },
        ],
      },
    }
  );
  await Booth.updateOne(
    { _id: booths2.get("B-01")._id },
    {
      $set: {
        description:
          "15-minute demos of the portable ECG and HbA1c strips. Bring a test result you want to understand better (please cover patient names).",
        products: ["HbA1c test strips", "Portable ECG", "Clinic dashboard"],
        staff: [
          { name: "Dr. Hira Shaikh", role: "Founder" },
          { name: "Owais Rehman", role: "Product Lead" },
        ],
      },
    }
  );
  await Booth.updateOne(
    { _id: booths3.get("A-01")._id },
    {
      $set: {
        description:
          "Tasting counter with the new low-sugar bar range and ready-to-cook daal kits. Samples are limited to 150 packs a day.",
        products: ["Dry-fruit energy bars", "Ready-to-cook daal kits", "Pickles"],
        staff: [
          { name: "Usman Tariq", role: "Director" },
          { name: "Saima Usman", role: "Quality Control" },
        ],
      },
    }
  );
  await Booth.updateOne(
    { _id: booths3.get("A-02")._id },
    {
      $set: {
        description:
          "A working 2x2 ft hydroponic setup, plus starter kits you can take home. We'll run a short demo every two hours.",
        products: ["Hydroponic lettuce", "Microgreens", "Greenhouse starter kits"],
        staff: [
          { name: "Maryam Javed", role: "Co-founder" },
          { name: "Ali Hamza", role: "Grower" },
        ],
      },
    }
  );
  await Booth.updateOne(
    { _id: booths4.get("C-02")._id },
    {
      $set: {
        description:
          "Modular display counters and recycled-wood shelving for showrooms. The corner unit is a prototype we're testing at this expo.",
        products: ["Modular display counters", "Recycled-wood shelving", "Custom desks"],
        staff: [
          { name: "Faisal Naveed", role: "Owner" },
          { name: "Sohail Abbas", role: "Workshop Supervisor" },
        ],
      },
    }
  );

  // ------------------------------------------------------------------ Exhibitor applications
  const app = async (expo, exhibitor, data, hours) => {
    const doc = new ExhibitorApplication({
      expo: expo._id,
      exhibitor: exhibitor._id,
      ...data,
    });
    await backdate(doc, hoursAgo(hours));
    return doc;
  };

  await app(expo1, optix, {
    companyName: "Optix Technologies",
    description:
      "We build battery-powered tracking devices and LoRa gateways for warehouses, cold-chain fleets and factory floors.",
    productsServices: "Asset tracking tags, LoRa gateways, Cold-chain sensors",
    website: "https://optixtech.pk",
    status: "approved",
    adminNote: "Approved. Booth A-01 is in Hall A, close to the demo area. Let me know if you need a second power socket.",
    booth: booths1.get("A-01")._id,
    reviewedAt: hoursAgo(120),
  }, 150);

  await app(expo4, optix, {
    companyName: "Optix Technologies",
    description: "Fleet tracking hardware for bikes, vans and small delivery fleets.",
    productsServices: "Fleet tracker, Fuel sensors, Route dashboard",
    website: "https://optixtech.pk",
    status: "approved",
    adminNote: "See you in Hall C. Please share your power requirements with the venue team by Friday.",
    booth: booths4.get("C-01")._id,
    reviewedAt: hoursAgo(96),
  }, 140);

  await app(expo2, optix, {
    companyName: "Optix Technologies",
    description: "Asset tracking for hospital equipment and cold storage.",
    productsServices: "Asset tracking tags, Cold-chain sensors",
    website: "https://optixtech.pk",
    status: "rejected",
    adminNote: "Thanks for applying. This edition is limited to clinical and diagnostics exhibitors, so we can't offer you a booth this time.",
    reviewedAt: hoursAgo(144),
  }, 160);

  await app(expo2, medixa, {
    companyName: "Medixa Diagnostics",
    description: "Portable ECG and low-cost diagnostic strips for small clinics.",
    productsServices: "HbA1c test strips, Portable ECG, Clinic dashboard",
    website: "https://medixa.pk",
    status: "approved",
    adminNote: "Approved for B-01. There's a water line nearby if you need it for demos.",
    booth: booths2.get("B-01")._id,
    reviewedAt: hoursAgo(72),
  }, 110);

  await app(expo1, medixa, {
    companyName: "Medixa Diagnostics",
    description:
      "We make a small portable ECG and a clinic dashboard. It's half hardware, half software, so we're not sure if we fit TechFest. Happy to show it if there's space.",
    productsServices: "Portable ECG, Clinic dashboard, Diagnostic strips",
    website: "https://medixa.pk",
    status: "pending",
  }, 48);

  await app(expo3, zaiqa, {
    companyName: "Zaiqa Foods",
    description: "Packaged snacks and ready-to-cook kits made in Multan.",
    productsServices: "Dry-fruit energy bars, Ready-to-cook daal kits, Pickles",
    website: "https://zaiqafoods.pk",
    status: "approved",
    adminNote: "Approved. Please bring samples for the tasting counter. We'll have a fridge behind A-01.",
    booth: booths3.get("A-01")._id,
    reviewedAt: hoursAgo(168),
  }, 190);

  await app(expo2, zaiqa, {
    companyName: "Zaiqa Foods",
    description:
      "We'd like to sample the low-sugar bar range at the health expo. Most of our customers ask for options with less refined sugar.",
    productsServices: "Low-sugar energy bars, Dry-fruit bars",
    website: "https://zaiqafoods.pk",
    status: "pending",
  }, 5);

  await app(expo1, zaiqa, {
    companyName: "Zaiqa Foods",
    description: "Packaged snacks and ready-to-cook meal kits.",
    productsServices: "Energy bars, Daal kits, Pickles",
    website: "https://zaiqafoods.pk",
    status: "rejected",
    adminNote: "TechFest is focused on technology products, so a food brand isn't the right fit this time.",
    reviewedAt: hoursAgo(216),
  }, 220);

  await app(expo3, verde, {
    companyName: "Verde Farms",
    description: "Rooftop hydroponic farm selling greens and starter kits in Lahore.",
    productsServices: "Hydroponic lettuce, Microgreens, Greenhouse starter kits",
    website: "https://verdefarms.pk",
    status: "approved",
    adminNote: "Approved for A-02. The greenhouse kit can be assembled on day one, but please keep the water use under 20 litres.",
    booth: booths3.get("A-02")._id,
    reviewedAt: hoursAgo(144),
  }, 170);

  await app(expo2, verde, {
    companyName: "Verde Farms",
    description: "Hydroponic greens and home growing kits.",
    productsServices: "Microgreens, Starter kits",
    website: "https://verdefarms.pk",
    status: "rejected",
    adminNote: "This expo is for clinical and diagnostics exhibitors. Nutrition brands aren't eligible this edition.",
    reviewedAt: hoursAgo(120),
  }, 150);

  await app(expo1, skillbridge, {
    companyName: "SkillBridge",
    description:
      "We run short evening courses in Rawalpindi and would like a small booth to meet students and hiring partners. We can run a free portfolio review for attendees.",
    productsServices: "Web development course, Freelancing bootcamp",
    website: "https://skillbridge.pk",
    status: "pending",
  }, 20);

  await app(expo2, skillbridge, {
    companyName: "SkillBridge",
    description: "Evening courses for people moving into tech and design.",
    productsServices: "Web development course, Excel training",
    website: "https://skillbridge.pk",
    status: "rejected",
    adminNote: "We're keeping this expo to healthcare providers and medical suppliers.",
    reviewedAt: hoursAgo(96),
  }, 120);

  await app(expo4, kaya, {
    companyName: "Kaya Build Studio",
    description:
      "Small carpentry workshop making modular display counters and shelving from reclaimed wood. We'd like to show a showroom setup.",
    productsServices: "Modular display counters, Recycled-wood shelving, Custom desks",
    website: "https://kayabuild.pk",
    status: "approved",
    adminNote: "Approved for C-02. The corner units need to be assembled on site, so please coordinate with the venue team on load-in time.",
    booth: booths4.get("C-02")._id,
    reviewedAt: hoursAgo(48),
  }, 90);

  await app(expo1, kaya, {
    companyName: "Kaya Build Studio",
    description:
      "We make modular recycled-wood display counters for small startup booths. Could we show a couple of units near the demo area?",
    productsServices: "Display counters, Shelving",
    website: "https://kayabuild.pk",
    status: "pending",
  }, 10);

  await app(expo3, kaya, {
    companyName: "Kaya Build Studio",
    description: "Display furniture for farm shops and food stalls.",
    productsServices: "Display counters, Shelving",
    website: "https://kayabuild.pk",
    status: "rejected",
    adminNote: "Custom furniture isn't a fit for this expo.",
    reviewedAt: hoursAgo(192),
  }, 200);

  // Sync booth holders with approved applications
  await Booth.updateOne(
    { _id: booths1.get("A-01")._id },
    { $set: { exhibitor: optix._id, status: "allocated", views: 47 } }
  );
  await Booth.updateOne(
    { _id: booths4.get("C-01")._id },
    { $set: { exhibitor: optix._id, status: "allocated", views: 18 } }
  );
  await Booth.updateOne(
    { _id: booths2.get("B-01")._id },
    { $set: { exhibitor: medixa._id, status: "allocated", views: 29 } }
  );
  await Booth.updateOne(
    { _id: booths3.get("A-01")._id },
    { $set: { exhibitor: zaiqa._id, status: "allocated", views: 63 } }
  );
  await Booth.updateOne(
    { _id: booths3.get("A-02")._id },
    { $set: { exhibitor: verde._id, status: "allocated", views: 38 } }
  );
  await Booth.updateOne(
    { _id: booths4.get("C-02")._id },
    { $set: { exhibitor: kaya._id, status: "reserved", views: 9 } }
  );

  // ------------------------------------------------------------------ Sessions
  const sessionDocs = {};
  const mkSession = async (key, expo, data) => {
    sessionDocs[key] = await Session.create({ expo: expo._id, ...data });
  };

  await mkSession("t1", expo1, {
    title: "Opening keynote: Selling software from Karachi to the world",
    description:
      "What changed for Pakistani software exporters in the last three years, and what still gets in the way. Waqar shares numbers from his own company and three others.",
    speaker: "Waqar Hassan",
    speakerTitle: "CEO, Northline Systems",
    topic: "Business & export",
    location: "Main Stage",
    startTime: day(14, 10),
    endTime: day(14, 11),
    capacity: 250,
  });
  await mkSession("t2", expo1, {
    title: "Hardware is back: building small devices in Pakistan",
    description:
      "Lessons from assembling battery-powered tracking devices in Lahore: sourcing parts, testing at scale and dealing with customs.",
    speaker: "Asad Mehmood",
    speakerTitle: "Founder, Optix Technologies",
    topic: "Hardware",
    location: "Hall A Stage",
    startTime: day(14, 12, 30),
    endTime: day(14, 13, 30),
    capacity: 120,
  });
  await mkSession("t3", expo1, {
    title: "Shipping a first AI feature without rebuilding your product",
    description:
      "A walkthrough of a small support-assistant feature built on top of an existing web app, including what the team got wrong the first time.",
    speaker: "Omer Saeed",
    speakerTitle: "Head of Engineering, Payload Labs",
    topic: "Practical AI",
    location: "Hall A Stage",
    startTime: day(15, 11),
    endTime: day(15, 12),
    capacity: 90,
  });
  await mkSession("t4", expo1, {
    title: "Early-stage pitch showcase",
    description:
      "Eight early teams get six minutes each to present, followed by questions from the panel and the audience.",
    speaker: "Zainab Rizvi & Faraz Ahmed",
    speakerTitle: "Indus Seed Fund / Kite Capital",
    topic: "Startups",
    location: "Main Stage",
    startTime: day(15, 15),
    endTime: day(15, 17),
    capacity: 180,
  });
  await mkSession("h1", expo2, {
    title: "Opening panel: Making diagnostics affordable at the tehsil level",
    description:
      "Clinic owners, lab managers and public health people on what a basic diagnostic setup really costs to run.",
    speaker: "Dr. Farah Naz",
    speakerTitle: "Public Health Consultant",
    topic: "Access to care",
    location: "Hall B Stage",
    startTime: day(28, 10),
    endTime: day(28, 11, 15),
    capacity: 180,
  });
  await mkSession("h2", expo2, {
    title: "Portable tools for rural clinics: two live demos",
    description:
      "A look at Medixa's ECG reader and test strips, with results from three clinic pilots in Sindh.",
    speaker: "Dr. Hira Shaikh",
    speakerTitle: "Founder, Medixa Diagnostics",
    topic: "Diagnostics",
    location: "Hall B Stage",
    startTime: day(28, 12),
    endTime: day(28, 13),
    capacity: 100,
  });
  await mkSession("h3", expo2, {
    title: "Mental health at work: what managers keep getting wrong",
    description:
      "A practical session for clinic and hospital managers on workload, shift patterns and when to bring in outside help.",
    speaker: "Sadia Rehman",
    speakerTitle: "Clinical Psychologist",
    topic: "Wellbeing",
    location: "Hall B Stage",
    startTime: day(29, 11),
    endTime: day(29, 12),
    capacity: 80,
  });
  await mkSession("h4", expo2, {
    title: "Keeping patient records safe on a small clinic budget",
    description:
      "Simple steps for small clinics: staff access, backups, and what to ask your software vendor.",
    speaker: "Fahad Mirza",
    speakerTitle: "IT Lead, Meridian Clinics",
    topic: "Health data",
    location: "Hall B Stage",
    startTime: day(29, 14),
    endTime: day(29, 15),
    capacity: 70,
  });
  await mkSession("f1", expo3, {
    title: "Cold chain, honestly: what works between farm and shop",
    description:
      "Three operators compare notes on reducing spoilage without buying expensive equipment.",
    speaker: "Imran Bhatti",
    speakerTitle: "Supply Chain Lead, Kissan Direct",
    topic: "Supply chain",
    location: "Hall A Stage",
    startTime: day(-5, 11),
    endTime: day(-5, 12),
    capacity: 120,
  });
  await mkSession("f2", expo3, {
    title: "Hydroponics on a rooftop: a starter walkthrough",
    description:
      "How Verde set up its first 400 sq ft rooftop system, what it cost, and the mistakes worth avoiding.",
    speaker: "Maryam Javed",
    speakerTitle: "Co-founder, Verde Farms",
    topic: "Farming",
    location: "Hall A Stage",
    startTime: day(-5, 14),
    endTime: day(-5, 15),
    capacity: 60,
  });
  await mkSession("f3", expo3, {
    title: "Packaging that survives a 14-hour truck ride",
    description:
      "Practical packaging changes Zaiqa made after losing stock to heat and humidity during summer deliveries.",
    speaker: "Usman Tariq",
    speakerTitle: "Director, Zaiqa Foods",
    topic: "Food processing",
    location: "Hall A Stage",
    startTime: day(-4, 11),
    endTime: day(-4, 12),
    capacity: 80,
  });
  await mkSession("a1", expo4, {
    title: "The electric two-wheeler question: charging, range and after-sales",
    description:
      "What buyers actually ask before switching, and how three dealers are handling service and battery repairs.",
    speaker: "Hamza Rafiq",
    speakerTitle: "Co-founder, Voltway",
    topic: "EVs",
    location: "Hall C Stage",
    startTime: day(38, 11),
    endTime: day(38, 12),
    capacity: 150,
  });
  await mkSession("a2", expo4, {
    title: "Fleet tracking on a budget: what data do you actually need?",
    description:
      "A practical look at route, fuel and driver data for small delivery fleets, with a live dashboard demo.",
    speaker: "Asad Mehmood",
    speakerTitle: "Founder, Optix Technologies",
    topic: "Fleet tech",
    location: "Hall C Stage",
    startTime: day(38, 14),
    endTime: day(38, 15),
    capacity: 100,
  });
  await mkSession("a3", expo4, {
    title: "Right to repair and spare parts: a workshop owner's view",
    description:
      "What independent workshops need from manufacturers, and why some parts are still hard to source.",
    speaker: "Farid Anwar",
    speakerTitle: "Owner, Anwar Auto Works",
    topic: "Workshops",
    location: "Hall C Stage",
    startTime: day(39, 12),
    endTime: day(39, 13),
    capacity: 80,
  });
  await mkSession("a4", expo4, {
    title: "Setting up a showroom that sells: layout and display tips",
    description:
      "Small changes to lighting, display height and customer flow that make a showroom easier to shop.",
    speaker: "Faisal Naveed",
    speakerTitle: "Owner, Kaya Build Studio",
    topic: "Retail",
    location: "Hall C Stage",
    startTime: day(39, 15, 30),
    endTime: day(39, 16, 30),
    capacity: 70,
  });
  await mkSession("s1", expo5, {
    title: "Office hours: pricing your first paid pilot",
    description:
      "A small-group session for founders who are about to quote their first enterprise pilot. Bring a real number and we'll work through it.",
    speaker: "Zainab Rizvi",
    speakerTitle: "Partner, Indus Seed Fund",
    topic: "Fundraising",
    location: "Pitch Room",
    startTime: day(52, 11),
    endTime: day(52, 12),
    capacity: 60,
  });

  // ------------------------------------------------------------------ Registrations (backdated for the trend chart)
  const mkReg = async (user, expo, type, session, daysAgo) => {
    const r = new Registration({
      user: user._id,
      expo: expo._id,
      session: session ? session._id : null,
      type,
    });
    await backdate(r, hoursAgo(daysAgo * 24));
    return r;
  };

  // Expo registrations
  await mkReg(areeba, expo1, "expo", null, 18);
  await mkReg(zoya, expo1, "expo", null, 16);
  await mkReg(sameer, expo1, "expo", null, 14);
  await mkReg(taimoor, expo1, "expo", null, 12);
  await mkReg(junaid, expo1, "expo", null, 10);
  await mkReg(shayan, expo1, "expo", null, 8);
  await mkReg(hassan, expo1, "expo", null, 6);

  await mkReg(danish, expo2, "expo", null, 17);
  await mkReg(zoya, expo2, "expo", null, 14);
  await mkReg(anum, expo2, "expo", null, 11);
  await mkReg(rabia, expo2, "expo", null, 9);
  await mkReg(nimra, expo2, "expo", null, 7);
  await mkReg(mehwish, expo2, "expo", null, 5);
  await mkReg(hassan, expo2, "expo", null, 3);

  await mkReg(areeba, expo3, "expo", null, 22);
  await mkReg(danish, expo3, "expo", null, 20);
  await mkReg(taimoor, expo3, "expo", null, 16);
  await mkReg(nimra, expo3, "expo", null, 14);

  await mkReg(sameer, expo4, "expo", null, 16);
  await mkReg(junaid, expo4, "expo", null, 11);
  await mkReg(shayan, expo4, "expo", null, 9);
  await mkReg(mehwish, expo4, "expo", null, 7);

  // Session registrations
  await mkReg(areeba, expo1, "session", sessionDocs.t1, 17);
  await mkReg(zoya, expo1, "session", sessionDocs.t1, 15);
  await mkReg(sameer, expo1, "session", sessionDocs.t1, 13);
  await mkReg(taimoor, expo1, "session", sessionDocs.t1, 11);
  await mkReg(junaid, expo1, "session", sessionDocs.t1, 9);
  await mkReg(shayan, expo1, "session", sessionDocs.t1, 7);
  await mkReg(hassan, expo1, "session", sessionDocs.t1, 5);

  await mkReg(areeba, expo1, "session", sessionDocs.t2, 16);
  await mkReg(sameer, expo1, "session", sessionDocs.t2, 12);
  await mkReg(junaid, expo1, "session", sessionDocs.t2, 8);
  await mkReg(shayan, expo1, "session", sessionDocs.t2, 6);

  await mkReg(zoya, expo1, "session", sessionDocs.t3, 14);
  await mkReg(taimoor, expo1, "session", sessionDocs.t3, 10);
  await mkReg(junaid, expo1, "session", sessionDocs.t3, 7);
  await mkReg(hassan, expo1, "session", sessionDocs.t3, 4);

  await mkReg(areeba, expo1, "session", sessionDocs.t4, 15);
  await mkReg(zoya, expo1, "session", sessionDocs.t4, 13);
  await mkReg(taimoor, expo1, "session", sessionDocs.t4, 9);
  await mkReg(shayan, expo1, "session", sessionDocs.t4, 5);

  await mkReg(danish, expo2, "session", sessionDocs.h1, 16);
  await mkReg(zoya, expo2, "session", sessionDocs.h1, 13);
  await mkReg(anum, expo2, "session", sessionDocs.h1, 10);
  await mkReg(rabia, expo2, "session", sessionDocs.h1, 8);
  await mkReg(nimra, expo2, "session", sessionDocs.h1, 6);
  await mkReg(mehwish, expo2, "session", sessionDocs.h1, 4);

  await mkReg(danish, expo2, "session", sessionDocs.h2, 15);
  await mkReg(anum, expo2, "session", sessionDocs.h2, 9);
  await mkReg(rabia, expo2, "session", sessionDocs.h2, 7);
  await mkReg(hassan, expo2, "session", sessionDocs.h2, 2);

  await mkReg(zoya, expo2, "session", sessionDocs.h3, 12);
  await mkReg(nimra, expo2, "session", sessionDocs.h3, 5);
  await mkReg(mehwish, expo2, "session", sessionDocs.h3, 3);

  await mkReg(danish, expo2, "session", sessionDocs.h4, 14);
  await mkReg(rabia, expo2, "session", sessionDocs.h4, 6);

  await mkReg(areeba, expo3, "session", sessionDocs.f1, 21);
  await mkReg(danish, expo3, "session", sessionDocs.f1, 19);
  await mkReg(taimoor, expo3, "session", sessionDocs.f1, 15);

  await mkReg(areeba, expo3, "session", sessionDocs.f2, 20);
  await mkReg(taimoor, expo3, "session", sessionDocs.f2, 14);
  await mkReg(nimra, expo3, "session", sessionDocs.f2, 13);

  await mkReg(danish, expo3, "session", sessionDocs.f3, 18);
  await mkReg(nimra, expo3, "session", sessionDocs.f3, 12);

  await mkReg(sameer, expo4, "session", sessionDocs.a1, 15);
  await mkReg(junaid, expo4, "session", sessionDocs.a1, 10);
  await mkReg(mehwish, expo4, "session", sessionDocs.a1, 6);

  await mkReg(sameer, expo4, "session", sessionDocs.a2, 14);
  await mkReg(shayan, expo4, "session", sessionDocs.a2, 8);
  await mkReg(mehwish, expo4, "session", sessionDocs.a2, 5);

  await mkReg(junaid, expo4, "session", sessionDocs.a3, 9);
  await mkReg(shayan, expo4, "session", sessionDocs.a3, 7);

  // Bookmarks
  const mkBookmark = async (user, session, daysAgo) => {
    const b = new Bookmark({ user: user._id, session: session._id });
    await backdate(b, hoursAgo(daysAgo * 24));
  };
  await mkBookmark(areeba, sessionDocs.t3, 11);
  await mkBookmark(areeba, sessionDocs.h2, 4);
  await mkBookmark(zoya, sessionDocs.h4, 2);
  await mkBookmark(anum, sessionDocs.t4, 6);
  await mkBookmark(rabia, sessionDocs.a1, 3);
  await mkBookmark(nimra, sessionDocs.t1, 5);
  await mkBookmark(shayan, sessionDocs.h2, 2);
  await mkBookmark(hassan, sessionDocs.f1, 1);

  // ------------------------------------------------------------------ Messages
  const msg = async (from, to, content, h, read = true) => {
    const m = new Message({
      sender: from._id,
      receiver: to._id,
      content,
      readAt: read ? hoursAgo(Math.max(h - 0.25, 0.1)) : null,
    });
    await backdate(m, hoursAgo(h));
  };

  await msg(areeba, optix, "Hi, I saw Optix is at TechFest. Will you have the cold-chain sensor at booth A-01?", 30);
  await msg(optix, areeba, "Yes, two units running on the demo table. Booth A-01, Hall A.", 29);
  await msg(areeba, optix, "Is the gateway demo live or recorded?", 5);
  await msg(optix, areeba, "Live. We'll also have a dashboard showing a fridge in Lahore in real time.", 4, false);

  await msg(sameer, optix, "AoA. Will you have the fleet tracker at the Auto Expo as well?", 22);
  await msg(optix, sameer, "Walaikum Assalam. Yes, C-01. It's more focused on bikes and small vans there.", 21);

  await msg(zoya, medixa, "Salam. Is the portable ECG available for a demo at the health expo?", 18);
  await msg(medixa, zoya, "Walaikum Assalam. Yes, we'll be at B-01. Bring a clinic colleague if you can, we're doing 15-minute demos.", 17, false);

  await msg(anum, medixa, "Hello, I run a 4-doctor clinic in Johar Town. What does the ECG + dashboard setup cost?", 12);
  await msg(medixa, anum, "Hi Anum, it depends on the test types you need. There's a simple price sheet at the booth, and I can share a rough range on WhatsApp if you prefer.", 11);

  await msg(areeba, zaiqa, "Is the low-sugar bar range coming to the health expo too?", 8);
  await msg(zaiqa, areeba, "We've applied, waiting for approval. If we get in, we'll bring samples.", 7, false);

  await msg(junaid, admin, "Assalam o Alaikum. I registered for AgriFresh but couldn't attend the second day. Will the session recordings be shared?", 52);
  await msg(admin, junaid, "Walaikum Assalam. We recorded two of the three sessions. I'll email the links to registered attendees this week.", 50);

  await msg(kaya, admin, "Hi, Kaya Build Studio here. We reserved C-02 for Auto & Mobility Expo. Can we get one extra table for a display counter demo?", 6, false);
  await msg(skillbridge, admin, "Salam. Our TechFest application is still pending. Is there anything else you need from us?", 3, false);

  await msg(areeba, danish, "Are you going to the hardware talk on day 1?", 26);
  await msg(danish, areeba, "Yes, planning to. Let's meet near the Hall A stage before it starts.", 25);

  // ------------------------------------------------------------------ Feedback
  const fb = async (user, data, h) => {
    const f = new Feedback({ user: user._id, ...data });
    await backdate(f, hoursAgo(h));
  };

  await fb(areeba, {
    expo: expo1._id,
    type: "suggestion",
    subject: "A printable floor plan for parents",
    message:
      "I know the map is in the app, but my father isn't comfortable using it. A one-page PDF we can print at home would be handy.",
    status: "open",
  }, 36);

  await fb(danish, {
    expo: expo1._id,
    type: "suggestion",
    subject: "Share session links on WhatsApp",
    message:
      "I keep sending session details to friends on WhatsApp. A share button on each session would save a step.",
    status: "open",
  }, 28);

  await fb(zoya, {
    expo: expo2._id,
    type: "question",
    subject: "Will there be a certificate of attendance?",
    message: "I need something for my employer. Will attendees get a certificate after the health expo?",
    status: "resolved",
    adminReply:
      "Yes. We'll email a digital attendance certificate to everyone who checks in. It should go out within a week of the expo.",
  }, 44);

  await fb(zaiqa, {
    expo: expo3._id,
    type: "suggestion",
    subject: "Put the tasting counter near the entrance",
    message:
      "The tasting counter was tucked away in the corner. Next time, put food samples closer to the entrance so people find them.",
    status: "resolved",
    adminReply:
      "Fair point. We're marking a tasting zone near the main aisle for the next food expo.",
  }, 70);

  await fb(kaya, {
    expo: expo4._id,
    type: "question",
    subject: "Extra table for the booth demo",
    message:
      "We reserved C-02 and want to assemble a display counter on site. Is there space for one extra table behind the booth?",
    status: "in-progress",
    adminReply: "I've asked the venue team. Will confirm by Thursday.",
  }, 6);

  // ------------------------------------------------------------------ Session counters (kept in sync with real registrations)
  const counts = await Registration.aggregate([
    { $match: { type: "session", session: { $ne: null } } },
    { $group: { _id: "$session", count: { $sum: 1 } } },
  ]);
  for (const row of counts) {
    await Session.updateOne({ _id: row._id }, { $set: { registeredCount: row.count } });
  }

  // ------------------------------------------------------------------ Notifications (persisted in MongoDB)
  const notif = async (recipient, title, message, opts, h, read = false) => {
    const n = new Notification({
      recipient: recipient._id,
      title,
      message,
      ...opts,
      readAt: read ? hoursAgo(Math.max(h - 0.5, 0.1)) : null,
    });
    await backdate(n, hoursAgo(h));
  };

  await notif(areeba, "Session confirmed", "You're booked for “Opening keynote: Selling software from Karachi to the world” at TechFest Karachi.", { link: `/app/expos/${expo1._id}`, type: "success" }, 16 * 24, true);
  await notif(areeba, "New message from Asad Mehmood", "Live. We'll also have a dashboard showing a fridge in Lahore in real time.", { link: `/app/messages?to=${optix._id}`, type: "info" }, 4);
  await notif(areeba, "New message from Usman Tariq", "We've applied, waiting for approval. If we get in, we'll bring samples.", { link: `/app/messages?to=${zaiqa._id}`, type: "info" }, 7);

  await notif(zoya, "New message from Dr. Hira Shaikh", "Walaikum Assalam. Yes, we'll be at B-01. Bring a clinic colleague if you can, we're doing 15-minute demos.", { link: `/app/messages?to=${medixa._id}`, type: "info" }, 17);
  await notif(zoya, "Session confirmed", "Your seat for “Portable tools for rural clinics: two live demos” at Lahore Health & Care Expo is confirmed.", { link: `/app/expos/${expo2._id}`, type: "success" }, 12 * 24, true);

  await notif(danish, "Session confirmed", "You're booked for “Opening panel: Making diagnostics affordable at the tehsil level” at Lahore Health & Care Expo.", { link: `/app/expos/${expo2._id}`, type: "success" }, 15 * 24, true);
  await notif(anum, "Session confirmed", "Your seat for the opening panel at Lahore Health & Care Expo is confirmed.", { link: `/app/expos/${expo2._id}`, type: "success" }, 9 * 24, true);
  await notif(junaid, "Reply from the organizer", "Walaikum Assalam. We recorded two of the three sessions. I'll email the links to registered attendees this week.", { link: `/app/messages?to=${admin._id}`, type: "info" }, 50, true);
  await notif(junaid, "Session confirmed", "Your seat for “The electric two-wheeler question” at Auto & Mobility Expo is booked.", { link: `/app/expos/${expo4._id}`, type: "success" }, 9 * 24, true);
  await notif(nimra, "Session confirmed", "You're booked for “Hydroponics on a rooftop: a starter walkthrough” at AgriFresh Expo.", { link: `/app/expos/${expo3._id}`, type: "success" }, 12 * 24, true);

  await notif(optix, "Application approved", "Your application for TechFest Karachi was approved. You can now reserve a booth.", { link: `/app/expos/${expo1._id}`, type: "success" }, 120, true);
  await notif(optix, "Booth allocated", "Booth A-01 at TechFest Karachi is yours. Hall A, near the demo area.", { link: `/app/expos/${expo1._id}`, type: "info" }, 118, true);
  await notif(optix, "Application approved", "Your application for Auto & Mobility Expo was approved. Booth C-01 is in Hall C.", { link: `/app/expos/${expo4._id}`, type: "success" }, 96, true);

  await notif(medixa, "Application approved", "Your application for Lahore Health & Care Expo was approved.", { link: `/app/expos/${expo2._id}`, type: "success" }, 72, true);
  await notif(medixa, "Booth allocated", "Booth B-01 at Lahore Health & Care Expo is confirmed.", { link: `/app/expos/${expo2._id}`, type: "info" }, 70, true);
  await notif(medixa, "New message from Zoya Zahid", "Salam. Is the portable ECG available for a demo at the health expo?", { link: `/app/messages?to=${zoya._id}`, type: "info" }, 18);

  await notif(zaiqa, "Application approved", "Your application for AgriFresh Expo was approved. Booth A-01 includes the tasting counter.", { link: `/app/expos/${expo3._id}`, type: "success" }, 168, true);
  await notif(zaiqa, "Application not approved", "Your application for TechFest Karachi was not approved. Note: TechFest is focused on technology products, so a food brand isn't the right fit this time.", { link: "/app", type: "warning" }, 216, true);
  await notif(verde, "Application approved", "Your application for AgriFresh Expo was approved. Booth A-02 is ready for the greenhouse setup.", { link: `/app/expos/${expo3._id}`, type: "success" }, 144, true);
  await notif(kaya, "Application approved", "Your application for Auto & Mobility Expo was approved. Booth C-02 is reserved for Kaya Build Studio.", { link: `/app/expos/${expo4._id}`, type: "success" }, 48, true);
  await notif(kaya, "Booth reserved", "C-02 at Auto & Mobility Expo is reserved for Kaya Build Studio pending final confirmation.", { link: `/app/expos/${expo4._id}`, type: "info" }, 47, true);

  await notif(admin, "New exhibitor application", "Dr. Hira Shaikh (Medixa Diagnostics) applied to exhibit at TechFest Karachi.", { link: `/app/expos/${expo1._id}`, type: "info" }, 48);
  await notif(admin, "New exhibitor application", "Kamran Qureshi (SkillBridge) applied to exhibit at TechFest Karachi.", { link: `/app/expos/${expo1._id}`, type: "info" }, 20);
  await notif(admin, "New exhibitor application", "Usman Tariq (Zaiqa Foods) applied to exhibit at Lahore Health & Care Expo.", { link: `/app/expos/${expo2._id}`, type: "info" }, 5);
  await notif(admin, "New message from Faisal Naveed", "Can we get one extra table for a display counter demo at C-02?", { link: `/app/messages?to=${kaya._id}`, type: "info" }, 6);
  await notif(admin, "New feedback received", "Faisal Naveed: Extra table for the booth demo", { link: "/app/feedback", type: "info" }, 6, true);
  await notif(admin, "New message from Kamran Qureshi", "Our TechFest application is still pending. Is there anything else you need from us?", { link: `/app/messages?to=${skillbridge._id}`, type: "info" }, 3);

  console.log("\n==============================================");
  console.log("  EventSphere seed completed successfully");
  console.log("==============================================");
  console.log("Accounts created (all email-verified):");
  console.log("  Organizer : admin@eventsphere.com / Admin@123");
  console.log("  Exhibitors: 6 accounts (password Exhibitor@123)");
  console.log("  Attendees : 12 accounts (password Attendee@123)");
  console.log("  Example   : asad@optixtech.pk / Exhibitor@123");
  console.log("              areeba.nadeem@gmail.com / Attendee@123");
  console.log("  Full list : see README.md -> Seeded accounts");
  console.log("Data: 5 expos, 45 booths, 15 applications, 16 sessions, 72 registrations,");
  console.log("      8 bookmarks, 18 messages, 5 feedback entries, 27 notifications.");
  console.log("==============================================\n");

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

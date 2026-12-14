import dotenv from "dotenv";
  import mongoose from "mongoose";
  import bcrypt from "bcryptjs";
  import { Package } from "./models/Package.js";
  import { Team } from "./models/Team.js";
  import { User } from "./models/User.js";

  dotenv.config();

  const MONGODB_URI = process.env.MONGODB_URI || "";

  async function seed() {
    await mongoose.connect(MONGODB_URI);

    const packageCount = await Package.countDocuments();
    if (packageCount === 0) {
      await Package.insertMany([
        { name: "Starter",   tzsPrice: 1500,  txAmount: 10,  bonusTx: 0,  isBestDeal: false, active: true, order: 1 },
        { name: "Basic",     tzsPrice: 2500,  txAmount: 20,  bonusTx: 0,  isBestDeal: false, active: true, order: 2 },
        { name: "Standard",  tzsPrice: 3500,  txAmount: 30,  bonusTx: 0,  isBestDeal: false, active: true, order: 3 },
        { name: "Best Deal", tzsPrice: 5000, txAmount: 50,  bonusTx: 20, isBestDeal: true,  active: true, order: 4 },
        { name: "Pro",       tzsPrice: 6000, txAmount: 50,  bonusTx: 0,  isBestDeal: false, active: true, order: 5 },
        { name: "Elite",     tzsPrice: 10000, txAmount: 100, bonusTx: 0,  isBestDeal: false, active: true, order: 6 },
        { name: "Ultimate",  tzsPrice: 20000, txAmount: 200, bonusTx: 0,  isBestDeal: false, active: true, order: 7 }
      ]);
    }

    const teamCount = await Team.countDocuments();
    if (teamCount === 0) {
      await Team.insertMany([
        { name: "toxic-host1", active: true },
        { name: "toxic-host2", active: true }
      ]);
    }

    const adminEmail = "xhclinton@gmail.com";
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash("@Xhclinton1", 12);
      await User.create({
        email: adminEmail,
        passwordHash,
        txCoins: 999999,
        usedFreeTrial: false,
        trialPhoneNumbers: [],
        bots: []
      });
    } else if (existingAdmin.txCoins < 999999) {
      await User.updateOne({ email: adminEmail }, { txCoins: 999999 });
    }

    await mongoose.disconnect();
  }

  seed().catch(err => {
    process.stderr.write(String(err) + "\n");
    process.exit(1);
  });
  
import mongoose, { Schema, Document } from "mongoose";

export interface IBanner extends Document {
  imageUrl: string;
  link: string;
  title: string;
  description: string;
  platform: string;
  destination: string;
  active: boolean;
  order: number;
  clicks: number;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

const BannerSchema = new Schema<IBanner>({
  imageUrl: { type: String, required: true },
  link: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  platform: {
    type: String,
    enum: [
      "youtube", "twitter", "instagram", "facebook", "tiktok",
      "telegram", "whatsapp", "linkedin", "snapchat", "pinterest",
      "reddit", "tumblr", "quora", "mastodon", "signal",
      "twitch", "netflix", "spotify", "apple-music", "soundcloud",
      "audible", "hulu", "disney-plus",
      "amazon", "ebay", "etsy", "shopify", "alibaba",
      "walmart", "best-buy", "target",
      "github", "gitlab", "stackoverflow", "dev-to", "medium",
      "hashnode", "product-hunt", "figma",
      "steam", "epic-games", "playstation", "xbox", "nintendo",
      "roblox", "minecraft", "discord",
      "patreon", "kickstarter", "indiegogo", "substack",
      "newsletter", "website", "blog", "podcast"
    ],
    default: "website"
  },
  destination: { type: String, default: "Visit Site" },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  clicks: { type: Number, default: 0 },
  views: { type: Number, default: 0 }
}, { timestamps: true });

export const Banner = mongoose.model<IBanner>("Banner", BannerSchema);
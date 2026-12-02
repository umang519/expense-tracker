import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface ICategory extends Document {
  userId: Types.ObjectId;
  name: string;
  color: string;
  sortOrder: number;
  isArchived: boolean;
  // null/missing = top-level group; otherwise the same user's group this is a
  // subcategory of (max depth 2 — enforced in the route handlers).
  parentId?: Types.ObjectId | null;
  icon?: string | null;
  // Stable key from lib/categoryCatalog.ts for seeded/adopted categories;
  // missing for user-created ones.
  templateKey?: string | null;
}

const CategorySchema = new Schema<ICategory>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  color: {
    type: String,
    required: true,
  },
  sortOrder: {
    type: Number,
    required: true,
    default: 0,
  },
  isArchived: {
    type: Boolean,
    default: false,
  },
  // No defaults on the new fields: Mongoose applies defaults when hydrating
  // old docs, which would make them look different from what's stored.
  parentId: {
    type: Schema.Types.ObjectId,
    ref: "Category",
  },
  icon: {
    type: String,
  },
  templateKey: {
    type: String,
  },
});

// One catalog entry per user — the safety net that makes catalog seeding and
// upgrading idempotent even if two runs race. Partial so existing/user-created
// categories (no templateKey) are untouched by the index.
CategorySchema.index(
  { userId: 1, templateKey: 1 },
  { unique: true, partialFilterExpression: { templateKey: { $type: "string" } } }
);

const Category: Model<ICategory> =
  mongoose.models.Category ??
  mongoose.model<ICategory>("Category", CategorySchema);

export default Category;

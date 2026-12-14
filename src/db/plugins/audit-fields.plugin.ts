import { AsyncLocalStorage } from "node:async_hooks";
import mongoose, { Schema } from "mongoose";

export interface ActorInfo {
  userId?: string;
  userName?: string;
}

export const actorContext = new AsyncLocalStorage<ActorInfo>();

export function setCurrentActor(actor: ActorInfo): void {
  actorContext.enterWith(actor);
}

export function getCurrentActor(): ActorInfo | undefined {
  return actorContext.getStore();
}

export function runWithActor<T>(actor: ActorInfo, fn: () => T): T {
  return actorContext.run(actor, fn);
}

/**
 * Adds createdBy/createdByName, updatedBy/updatedByName, and deletedBy/deletedByName/deletedAt/isDeleted
 * tracking fields to a Mongoose schema and auto-populates them from the current request actor.
 */
export function auditFieldsPlugin(schema: Schema): void {
  const fieldsToAdd: mongoose.SchemaDefinition = {};
  if (!schema.path("createdBy")) {
    fieldsToAdd.createdBy = { type: Schema.Types.ObjectId, ref: "User" };
  }
  if (!schema.path("createdByName")) {
    fieldsToAdd.createdByName = { type: String, trim: true };
  }
  if (!schema.path("updatedBy")) {
    fieldsToAdd.updatedBy = { type: Schema.Types.ObjectId, ref: "User" };
  }
  if (!schema.path("updatedByName")) {
    fieldsToAdd.updatedByName = { type: String, trim: true };
  }
  if (!schema.path("deletedBy")) {
    fieldsToAdd.deletedBy = { type: Schema.Types.ObjectId, ref: "User" };
  }
  if (!schema.path("deletedByName")) {
    fieldsToAdd.deletedByName = { type: String, trim: true };
  }
  if (!schema.path("deletedAt")) {
    fieldsToAdd.deletedAt = { type: Date };
  }
  if (!schema.path("isDeleted")) {
    fieldsToAdd.isDeleted = { type: Boolean, default: false, index: true };
  }

  if (Object.keys(fieldsToAdd).length > 0) {
    schema.add(fieldsToAdd);
  }

  schema.pre("save", function () {
    const actor = getCurrentActor();
    if (!actor?.userId && !actor?.userName) return;

    const actorObjectId =
      actor.userId && mongoose.Types.ObjectId.isValid(actor.userId)
        ? new mongoose.Types.ObjectId(actor.userId)
        : undefined;

    if (this.isNew) {
      if (actorObjectId && !this.get("createdBy")) {
        this.set("createdBy", actorObjectId);
      }
      if (actor.userName && !this.get("createdByName")) {
        this.set("createdByName", actor.userName);
      }
    }

    if (actorObjectId) {
      this.set("updatedBy", actorObjectId);
    }
    if (actor.userName) {
      this.set("updatedByName", actor.userName);
    }
  });

  schema.pre(["findOneAndUpdate", "updateOne", "updateMany"], function () {
    const actor = getCurrentActor();
    if (!actor?.userId && !actor?.userName) return;

    const update = (this.getUpdate() || {}) as Record<string, unknown>;
    const actorObjectId =
      actor.userId && mongoose.Types.ObjectId.isValid(actor.userId)
        ? new mongoose.Types.ObjectId(actor.userId)
        : undefined;

    const setObj = (update.$set as Record<string, unknown>) || {};
    if (actorObjectId && !setObj.updatedBy) {
      setObj.updatedBy = actorObjectId;
    }
    if (actor.userName && !setObj.updatedByName) {
      setObj.updatedByName = actor.userName;
    }
    if (Object.keys(setObj).length > 0) {
      update.$set = setObj;
      this.setUpdate(update);
    }
  });

  schema.pre(["find", "findOne", "countDocuments"], function () {
    const filter = this.getFilter() as Record<string, unknown>;
    if (filter.isDeleted === undefined && !this.getOptions().includeDeleted) {
      this.where({ isDeleted: { $ne: true } });
    }
  });
}

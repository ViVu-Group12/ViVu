import { relations } from 'drizzle-orm/relations';
import {
  users,
  sessions,
  trips,
  tripMembers,
  tripDays,
  activities,
  reviews,
  reviewAttachments,
  expenses,
  expenseShares,
} from './schema.js';

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  trips: many(trips),
  tripMembers: many(tripMembers),
  reviews: many(reviews),
  reviewAttachments: many(reviewAttachments),
}));

export const reviewsRelations = relations(reviews, ({ one, many }) => ({
  author: one(users, {
    fields: [reviews.authorUserId],
    references: [users.id],
  }),
  attachments: many(reviewAttachments),
}));

export const reviewAttachmentsRelations = relations(reviewAttachments, ({ one }) => ({
  review: one(reviews, {
    fields: [reviewAttachments.reviewId],
    references: [reviews.id],
  }),
  owner: one(users, {
    fields: [reviewAttachments.ownerUserId],
    references: [users.id],
  }),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  user: one(users, {
    fields: [trips.ownerId],
    references: [users.id],
  }),
  tripMembers: many(tripMembers),
  tripDays: many(tripDays),
  expenses: many(expenses),
}));

export const tripMembersRelations = relations(tripMembers, ({ one, many }) => ({
  trip: one(trips, {
    fields: [tripMembers.tripId],
    references: [trips.id],
  }),
  user: one(users, {
    fields: [tripMembers.userId],
    references: [users.id],
  }),
  paidExpenses: many(expenses),
  expenseShares: many(expenseShares),
}));

export const expensesRelations = relations(expenses, ({ one, many }) => ({
  trip: one(trips, {
    fields: [expenses.tripId],
    references: [trips.id],
  }),
  payerMember: one(tripMembers, {
    fields: [expenses.payerMemberId],
    references: [tripMembers.id],
  }),
  shares: many(expenseShares),
}));

export const expenseSharesRelations = relations(expenseShares, ({ one }) => ({
  expense: one(expenses, {
    fields: [expenseShares.expenseId],
    references: [expenses.id],
  }),
  member: one(tripMembers, {
    fields: [expenseShares.memberId],
    references: [tripMembers.id],
  }),
}));

export const tripDaysRelations = relations(tripDays, ({ one, many }) => ({
  trip: one(trips, {
    fields: [tripDays.tripId],
    references: [trips.id],
  }),
  activities: many(activities),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  tripDay: one(tripDays, {
    fields: [activities.tripDayId],
    references: [tripDays.id],
  }),
}));

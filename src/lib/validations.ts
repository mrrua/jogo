import { z } from "zod";
import { MAX_TEAMS } from "@/lib/outcome";
import { OUTCOME_MODES } from "@/lib/outcome";

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
  ownerDisplayName: z.string().trim().min(1, "Your name is required").max(80),
});

export const renameGroupSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().trim().min(1, "Group name is required").max(80),
});

export const addMemberSchema = z.object({
  groupId: z.string().min(1),
  displayName: z.string().trim().min(1, "Name is required").max(80),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  avatarColor: z.string().optional(),
  isGuest: z.boolean().optional(),
});

export const updateMemberSchema = z.object({
  memberId: z.string().min(1),
  displayName: z.string().trim().min(1).max(80),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  avatarColor: z.string().optional(),
  isGuest: z.boolean().optional(),
});

export const createGameSchema = z.object({
  name: z.string().trim().min(1, "Game name is required").max(120),
  category: z.string().trim().min(1),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  minPlayers: z.coerce.number().int().min(1).optional().nullable(),
  maxPlayers: z.coerce.number().int().min(1).optional().nullable(),
});

export const recordSessionSchema = z.object({
  groupId: z.string().min(1),
  gameId: z.string().min(1),
  playedAt: z.string().min(1),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  outcomeMode: z.enum(OUTCOME_MODES).default("winner"),
  winnerIds: z.array(z.string()).default([]),
  participants: z
    .array(
      z.object({
        memberId: z.string().min(1),
        score: z.coerce.number().optional().nullable(),
        placement: z.coerce.number().int().min(1).optional().nullable(),
        team: z.number().int().min(1).max(MAX_TEAMS).optional().nullable(),
      }),
    )
    .min(1, "Select at least 1 player"),
  winningTeam: z.number().int().min(1).max(MAX_TEAMS).optional().nullable(),
  coopWon: z.boolean().optional().nullable(),
  highlightNote: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const GAME_CATEGORIES = [
  "Board game",
  "Card game",
  "Party game",
  "Video game",
  "Sports",
  "Other",
] as const;

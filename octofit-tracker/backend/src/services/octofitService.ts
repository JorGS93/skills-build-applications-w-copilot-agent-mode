import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'A valid activity is required');

  const { userId, teamId, type, minutes } = input;
  if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId)) {
    throw httpError(400, 'A valid userId is required');
  }
  if (typeof teamId !== 'string' || !mongoose.isValidObjectId(teamId)) {
    throw httpError(400, 'A valid teamId is required');
  }
  if (typeof type !== 'string' || !type.trim()) throw httpError(400, 'A valid activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError(400, 'Minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'A valid team is required');

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) throw httpError(400, 'Team name is required');
  const mascot = typeof input.mascot === 'string' && input.mascot.trim() ? input.mascot.trim() : name;

  const memberValues = Array.isArray(input.members) ? input.members : [];
  if (memberValues.some((member) => typeof member !== 'string' || !mongoose.isValidObjectId(member))) {
    throw httpError(400, 'Team members must be valid user IDs');
  }
  const memberIds = memberValues as string[];
  if (memberIds.length) {
    const existingCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (existingCount !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  }

  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  if (!totals.length) return [];

  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const workouts = await Workout.find().lean();
  const goal = typeof user.fitnessGoal === 'string' ? user.fitnessGoal.toLowerCase() : '';
  const recentType = typeof recentActivity?.type === 'string' ? recentActivity.type.toLowerCase() : '';

  workouts.sort((left, right) => {
    const leftFocus = left.focus.toLowerCase();
    const rightFocus = right.focus.toLowerCase();
    const leftScore = (leftFocus === goal ? 2 : 0) + (leftFocus === recentType ? 1 : 0);
    const rightScore = (rightFocus === goal ? 2 : 0) + (rightFocus === recentType ? 1 : 0);
    return rightScore - leftScore;
  });

  return workouts.map((workout) => {
    const focus = workout.focus.toLowerCase();
    const reason = focus === goal
      ? `Matches your ${user.fitnessGoal} goal${recentType ? ` based on recent ${recentType} activity` : ''}.`
      : recentType
        ? `Matches your recent ${recentType} activity and supports fitness progress.`
        : `Matches your ${user.fitnessGoal} fitness goal.`;
    return { ...workout, reason };
  });
}

export { User };

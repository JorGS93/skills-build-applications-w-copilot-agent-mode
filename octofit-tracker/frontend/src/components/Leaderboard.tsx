import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type LeaderboardEntry = { teamName: string; totalPoints: number; rank: number };

export default function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((data) => setEntries(data.leaderboard))
      .catch(() => setError(true));
  }, []);

  return <CapabilityCard title="Leaderboard" description="Compare team point totals.">
    {error ? <p role="alert">Unable to load leaderboard.</p>
      : entries === null ? <p role="status">Loading leaderboard...</p>
      : entries.length === 0 ? <p>No leaderboard rankings yet.</p>
      : <ol className="list-group list-group-numbered">{entries.map((entry) => <li className="list-group-item d-flex justify-content-between" key={entry.teamName}><span>{entry.teamName}</span><strong>{entry.totalPoints}</strong></li>)}</ol>}
  </CapabilityCard>;
}

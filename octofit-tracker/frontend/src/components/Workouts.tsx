import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Workout = { title: string; reason: string };

export default function Workouts() {
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getJson<{ suggestions: Workout[] }>('/api/workouts/suggestions/mona%40example.com')
      .then((data) => setWorkouts(data.suggestions))
      .catch(() => setError(true));
  }, []);

  return <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns.">
    {error ? <p role="alert">Unable to load workout suggestions.</p>
      : workouts === null ? <p role="status">Loading workout suggestions...</p>
      : workouts.length === 0 ? <p>No workout suggestions available.</p>
      : <ul className="list-group">{workouts.map((workout) => <li className="list-group-item" key={workout.title}><strong>{workout.title}</strong><p className="mb-0">{workout.reason}</p></li>)}</ul>}
  </CapabilityCard>;
}

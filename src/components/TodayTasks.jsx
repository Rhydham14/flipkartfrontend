import { Link } from 'react-router-dom';
import Icon from './icons.jsx';
import { TaskCard, useTasks } from '../pages/Tasks.jsx';

// The most important open tasks, shown at the top of the dashboard.
export default function TodayTasks({ refreshKey }) {
  const { data, toggle } = useTasks(refreshKey);
  if (!data) return null;
  const open = data.tasks.filter((t) => !t.done);
  const done = data.tasks.length - open.length;
  const urgent = open.filter((t) => t.priority === 'high').length;
  const top = open.slice(0, 5);

  return (
    <div className="card todaytasks">
      <div className="dcard-head">
        <div>
          <h3><Icon name="check" size={18} /> Today's tasks</h3>
          <div className="muted small">
            {open.length ? `${open.length} to do${urgent ? ` · ${urgent} urgent` : ''} · ${done} done` : data.tasks.length ? `All ${data.tasks.length} done. Nice work.` : 'Nothing needs doing right now.'}
            {data.ai.at ? ' · planned by Gemini' : ''}
          </div>
        </div>
        <Link to="/tasks" className="btn">All tasks</Link>
      </div>
      {top.map((t) => <TaskCard key={t._id} t={t} onToggle={toggle} hubUrl={data.hubUrl} compact />)}
      {open.length > top.length && <Link to="/tasks" className="small">+ {open.length - top.length} more</Link>}
    </div>
  );
}

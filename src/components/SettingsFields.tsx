import { Settings } from '../../shared/types';
import { Field, inputClass } from './ui';

export function SettingsFields({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const number = (key: 'chatRounds' | 'commentRounds' | 'maxNominations' | 'turnLimit', label: string, max: number) => (
    <Field label={label}>
      <input
        type="number" min={0} max={max} className={inputClass} value={settings[key]}
        onChange={e => onChange({ [key]: Math.min(max, Math.max(0, Math.floor(Number(e.target.value)) || 0)) })}
      />
    </Field>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Who plays">
        <select className={inputClass} value={settings.backend} onChange={e => onChange({ backend: e.target.value as Settings['backend'] })}>
          <option value="claude">Claude, on your plan</option>
          <option value="practice">Practice players, no usage</option>
        </select>
      </Field>
      <Field label="Model">
        <select className={inputClass} value={settings.model} onChange={e => onChange({ model: e.target.value })}>
          <option value="haiku">Haiku (lightest)</option>
          <option value="sonnet">Sonnet</option>
          <option value="opus">Opus (heaviest)</option>
        </select>
      </Field>
      <Field label="Thinking effort">
        <select className={inputClass} value={settings.effort} onChange={e => onChange({ effort: e.target.value as Settings['effort'] })}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </Field>
      {number('turnLimit', 'Pause after this many turns (0 is never)', 10000)}
      {number('chatRounds', 'Private chat rounds per day', 5)}
      {number('commentRounds', 'Public comment rounds per day', 5)}
      {number('maxNominations', 'Nominations per day', 10)}
    </div>
  );
}

import { Button, Card } from './ui';

export function Guide({ onStart }: { onStart: () => void }) {
  return (
    <Card>
      <h2>Get started with production costing</h2>
      <p>Use the Dashboard to compare product costs, then open a cost card or try the invented Daily Report.</p>
      <Button onClick={onStart}>Open Dashboard</Button>
    </Card>
  );
}

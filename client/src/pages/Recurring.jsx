import RecurringItemsPage from '../components/recurring/RecurringItemsPage';
import { useRecurring } from '../hooks/useRecurring';

export default function Recurring() {
  return (
    <RecurringItemsPage
      title="Recurring Bills"
      emptyMessage="No recurring bills yet — add one, or wait for the app to detect a repeating pattern in your transactions."
      addLabel="Add Recurring Bill"
      isSubscription={false}
      useDataHook={useRecurring}
    />
  );
}

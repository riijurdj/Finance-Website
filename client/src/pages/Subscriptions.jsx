import RecurringItemsPage from '../components/recurring/RecurringItemsPage';
import { useSubscriptions } from '../hooks/useSubscriptions';

export default function Subscriptions() {
  return (
    <RecurringItemsPage
      title="Subscriptions"
      emptyMessage="No subscriptions yet — add one, or wait for the app to detect a repeating charge in your transactions."
      addLabel="Add Subscription"
      isSubscription
      useDataHook={useSubscriptions}
    />
  );
}

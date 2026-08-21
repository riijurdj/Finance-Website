import { useState } from 'react';
import { Target } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import FAB from '../components/common/FAB';
import GoalCard from '../components/goals/GoalCard';
import AddGoalModal from '../components/goals/AddGoalModal';
import { useGoals } from '../hooks/useGoals';

export default function Goals() {
  const { data: goals, isLoading, isError, refetch } = useGoals();
  const [showAddModal, setShowAddModal] = useState(false);

  if (isError) {
    return <ErrorState message="Couldn't load your goals." onRetry={refetch} />;
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Goals</h1>

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" />)}
        </div>
      ) : goals.length === 0 ? (
        <div className="mt-6">
          <Card tier="hero">
            <EmptyState
              icon={Target}
              message="No goals yet — set a target and see the pace you actually need to hit it."
              actionLabel="Add Goal"
              onAction={() => setShowAddModal(true)}
            />
          </Card>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((g) => <GoalCard key={g._id} {...g} />)}
        </div>
      )}

      <FAB onClick={() => setShowAddModal(true)} />
      {showAddModal && <AddGoalModal onClose={() => setShowAddModal(false)} />}
    </div>
  );
}

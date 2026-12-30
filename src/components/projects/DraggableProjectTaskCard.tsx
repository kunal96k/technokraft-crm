import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { ProjectTaskRecord, TaskStatus } from '../../types/projects';
import { ProjectTaskCard } from './ProjectTaskCard';
import { useAuth } from '../../context/AuthContext';
import { canModifyTask } from '../../utils/securityUtils';

interface DraggableProjectTaskCardProps {
  task: ProjectTaskRecord;
  onSelectTask?: (task: ProjectTaskRecord) => void;
  onMoveStage?: (id: number, newStage: TaskStatus, defectNotes?: string) => void;
  onDelete?: (task: ProjectTaskRecord) => void;
  onOpenDailyUpdate?: (task: ProjectTaskRecord) => void;
}

export const DraggableProjectTaskCard: React.FC<DraggableProjectTaskCardProps> = ({
  task,
  onSelectTask,
  onMoveStage,
  onDelete,
  onOpenDailyUpdate,
}) => {
  const { user: authUser } = useAuth();
  const canModify = canModifyTask(authUser, task);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: String(task.id),
    disabled: !canModify,
    data: {
      task,
      status: task.status,
    },
  });

  const style: React.CSSProperties = {
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
      : undefined,
    opacity: isDragging ? 0.35 : 1,
    touchAction: canModify ? 'none' : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`transition-opacity duration-150 ${isDragging ? 'cursor-grabbing z-50' : ''}`}
    >
      <ProjectTaskCard
        task={task}
        onSelectTask={onSelectTask}
        onMoveStage={onMoveStage}
        onDelete={onDelete}
        onOpenDailyUpdate={onOpenDailyUpdate}
        canModify={canModify}
        isDragging={isDragging}
        dragHandleProps={canModify ? { ...attributes, ...listeners } : undefined}
      />
    </div>
  );
};

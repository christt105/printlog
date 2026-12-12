interface ViewerStatusProps {
  message: string;
}

export function ViewerStatus({ message }: ViewerStatusProps) {
  return (
    <div class="viewer-status" role="status">
      {message}
    </div>
  );
}

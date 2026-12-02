interface LoadingProps {
  message?: string;
}

export default function Loading({ message = "Loading" }: LoadingProps) {
  return <p className="route-loading" role="status"><span className="spinner" />{message}</p>;
}

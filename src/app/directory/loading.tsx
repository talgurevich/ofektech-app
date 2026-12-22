import { ListSkeleton } from "@/components/skeletons";

export default function Loading() {
  return <ListSkeleton width="wide" filters action={false} />;
}

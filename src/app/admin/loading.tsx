import { BusaLoader } from "@/components/BusaLoader";

export default function AdminLoading() {
  return (
    <BusaLoader
      fullscreen
      size="lg"
      variant="dark"
      label="Loading BUSA Admin Dashboard..."
    />
  );
}

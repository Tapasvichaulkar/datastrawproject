
import ResourceManager from "./ResourceManager";

export default function Pods() {
  return (
    <ResourceManager
      title="Pods"
      endpoint="pods"
      fields={[
        "name",
        "process",
        "leadName",
        "description",
        "status",
      ]}
    />
  );
}

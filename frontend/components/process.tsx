import ResourceManager from "./ResourceManager";

export default function Processes() {
  return (
    <ResourceManager
      title="Processes"
      endpoint="processes"
      fields={["name", "description", "brand", "active"]}
    />
  );
}
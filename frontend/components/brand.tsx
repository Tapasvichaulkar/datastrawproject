import ResourceManager from "./ResourceManager";



export default function Brands() {
  return (
    <ResourceManager
      title="Brands"
      endpoint="brands"
      fields={["name", "description", "status"]}
    />
  );
}

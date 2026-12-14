
import ResourceManager from "./ResourceManager";

export default function WorkingRules() {
  return (
    <ResourceManager
      title="Working Rules"
      endpoint="working-rules"
      useWorkingRuleAPI
      fields={[
        "name",
        "minimumStaff",
        "startTime",
        "endTime",
      ]}
    />
  );
}

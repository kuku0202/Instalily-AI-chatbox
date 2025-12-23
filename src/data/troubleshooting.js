export const troubleshootingGuides = {
  "ice maker not working": {
    summary: "Step through water supply, temperature, then replace the ice maker or valve.",
    steps: [
      "Confirm freezer temp is between 0-5°F; warmer temps stall ice production.",
      "Verify the water line is not kinked and the shutoff valve is fully open.",
      "If the tray never fills, the water inlet valve (PS123485) is the highest-likelihood fix.",
      "If the tray fills but never harvests, swap the complete ice maker assembly (PS12711915)."
    ],
    parts: ["PS123485", "PS12711915"]
  },
  "dishwasher rack issues": {
    summary: "Uneven or dropping racks are almost always failed adjuster kits.",
    steps: [
      "Inspect upper rack wheels and side adjuster housings for cracks.",
      "If the rack leans or won't hold height, replace the adjuster kit (left & right).",
      "Install with power off; reuse the existing screws and track end caps."
    ],
    parts: ["PS11752778"]
  },
  "dishwasher not cleaning": {
    summary: "Check spray path, filter, then replace worn arms.",
    steps: [
      "Clean the filter and run hot water at the sink before starting a cycle.",
      "Ensure spray arms spin freely and jet holes are not split or blocked.",
      "Replace the lower spray arm assembly (PS5136129) if cracked or warped."
    ],
    parts: ["PS5136129"]
  },
  "frost buildup": {
    summary: "Heavy frost means defrost cycle failed — thermostat is common.",
    steps: [
      "Manually defrost to restore airflow, then address the root cause.",
      "If the evaporator fan hits ice often, replace the defrost thermostat (PS11750673).",
      "Keep door seals tight; if torn, replace the gasket (PS8729230)."
    ],
    parts: ["PS11750673", "PS8729230"]
  }
};

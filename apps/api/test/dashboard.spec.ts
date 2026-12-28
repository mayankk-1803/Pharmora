import { setup } from "../src/dashboard/service";
test.each([
  [true, 4, 100],
  [false, 3, 75],
] as const)(
  "setup with profile completion %s",
  (complete, completed, percentage) => {
    const result = setup(complete);
    expect(result).toMatchObject({ completed, total: 4, percentage });
    expect(result.items.filter((i) => i.state === "Unavailable")).toHaveLength(
      5,
    );
    expect(result.items[3].state).toBe(complete ? "Completed" : "Pending");
  },
);

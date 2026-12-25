import type { DraftTemplate } from '../types/draft';

export const DRAFT_TEMPLATES: DraftTemplate[] = [
  {
    id: 'student-gpa-lab',
    name: 'Student GPA & Aid Pipeline',
    description: 'Weighted GPA computation in Python piped through JS aid logic into a bar chart view.',
    difficulty: 'Beginner',
    tags: ['Python', 'JS', 'Chart'],
    nodes: [
      {
        id: 'note-1',
        type: 'noteNode',
        position: { x: 60, y: 24 },
        data: {
          kind: 'note',
          title: 'README.md',
          code: `# Student GPA & Merit Aid Pipeline
- Edit course grades inside \`pipelines/gpa_engine.py\`.
- Run the pipeline with \`Ctrl+Shift+Enter\` or **Run** in the bottom toolbar.
- Press \`Ctrl+K\` to open the Command Center or switch templates.
- Click **Share** to collaborate live with classmates over WebRTC.`,
        },
      },
      {
        id: 'py-1',
        type: 'codeNode',
        position: { x: 60, y: 275 },
        data: {
          kind: 'python',
          title: 'pipelines/gpa_engine.py',
          code: `# Runs locally in browser via Pyodide WASM
courses = [
    {"name": "CS 101", "credits": 4, "grade": 3.9},
    {"name": "Calc II", "credits": 4, "grade": 3.7},
    {"name": "Physics", "credits": 3, "grade": 3.8},
    {"name": "Writing", "credits": 3, "grade": 4.0},
    {"name": "Ethics", "credits": 2, "grade": 3.6},
]

total_credits = sum(c["credits"] for c in courses)
weighted = sum(c["credits"] * c["grade"] for c in courses)
gpa = round(weighted / total_credits, 2)

print(f"Analyzed {len(courses)} courses ({total_credits} credits)")
print(f"Weighted GPA: {gpa}")

# Assign 'result' to pass JSON downstream
result = {
    "gpa": gpa,
    "credits": total_credits,
    "top_course": max(courses, key=lambda c: c["grade"])["name"],
    "courses": courses,
}`,
        },
      },
      {
        id: 'js-1',
        type: 'codeNode',
        position: { x: 560, y: 275 },
        data: {
          kind: 'javascript',
          title: 'pipelines/merit_aid.js',
          code: `// Receives Python's 'result' as 'input'
if (!input) {
  console.log("Run gpa_engine.py first.");
  return null;
}

const tier =
  input.gpa >= 3.8 ? "Presidential Merit ($4,000)" :
  input.gpa >= 3.5 ? "Dean's Scholarship ($2,000)" :
  "Standard Aid";

console.log("GPA:", input.gpa, "| Tier:", tier);
return {
  ...input,
  tier,
  honors: input.gpa >= 3.75,
};`,
        },
      },
      {
        id: 'vis-1',
        type: 'codeNode',
        position: { x: 1060, y: 275 },
        data: {
          kind: 'visualizer',
          title: 'views/grade_chart.view.js',
          code: `// Return a __visual spec to render charts inside Draft
if (!input) {
  return null;
}

const palette = ['#0d99ff', '#38bdf8', '#2dd4bf', '#60a5fa', '#818cf8'];
return {
  __visual: 'bar',
  title: 'Semester GPA Breakdown',
  subtitle: input.tier,
  metrics: [
    { label: 'GPA', value: input.gpa.toFixed(2) },
    { label: 'Credits', value: input.credits },
    { label: 'Top Course', value: input.top_course },
  ],
  bars: input.courses.map((c, i) => ({
    label: c.name,
    value: c.grade,
    color: palette[i % palette.length],
  })),
};`,
        },
      },
    ],
    edges: [
      { id: 'e-py1-js1', source: 'py-1', target: 'js-1' },
      { id: 'e-js1-vis1', source: 'js-1', target: 'vis-1' },
    ],
  },
  {
    id: 'peer-study-debug',
    name: 'Two-Sum Test Runner',
    description: 'Collaborative algorithm session with a live test-suite table view.',
    difficulty: 'Beginner',
    tags: ['Python', 'Table'],
    nodes: [
      {
        id: 'note-study',
        type: 'noteNode',
        position: { x: 60, y: 24 },
        data: {
          kind: 'note',
          title: 'PROMPT.md',
          code: `# Two-Sum Study Challenge
Return indices of two numbers that add up to \`target\`.
- Target time complexity: \`O(n)\` with a dictionary.
- Edit \`solutions/two_sum.py\` and run the pipeline to update the test table.`,
        },
      },
      {
        id: 'py-study',
        type: 'codeNode',
        position: { x: 60, y: 265 },
        data: {
          kind: 'python',
          title: 'solutions/two_sum.py',
          code: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        need = target - num
        if need in seen:
            return [seen[need], i]
        seen[num] = i
    return []

tests = [
    ([2, 7, 11, 15], 9, [0, 1]),
    ([3, 2, 4], 6, [1, 2]),
    ([3, 3], 6, [0, 1]),
    ([1, 5, 8, 12], 13, [0, 3]),
]

results = []
for nums, target, expected in tests:
    actual = two_sum(nums, target)
    passed = actual == expected
    results.append({
        "case": f"{nums} -> {target}",
        "expected": str(expected),
        "actual": str(actual),
        "passed": passed,
    })

passed_count = sum(1 for r in results if r["passed"])
print(f"Passed {passed_count}/{len(results)} test cases")
result = {"passed": passed_count, "total": len(results), "rows": results}`,
        },
      },
      {
        id: 'vis-verify',
        type: 'codeNode',
        position: { x: 560, y: 265 },
        data: {
          kind: 'visualizer',
          title: 'views/test_suite.view.js',
          code: `if (!input) return null;

return {
  __visual: 'table',
  title: 'Test Suite Results',
  subtitle: input.passed === input.total ? 'All checks passed' : 'Checks failing',
  metrics: [
    { label: 'Passed', value: input.passed + ' / ' + input.total },
    { label: 'Status', value: input.passed === input.total ? 'PASS' : 'FAIL' },
  ],
  columns: ['Case', 'Expected', 'Actual', 'Result'],
  rows: input.rows.map((r) => [r.case, r.expected, r.actual, r.passed]),
};`,
        },
      },
    ],
    edges: [{ id: 'e-study', source: 'py-study', target: 'vis-verify' }],
  },
  {
    id: 'physics-stem-lab',
    name: 'Projectile Kinematics Lab',
    description: 'Compute projectile trajectory points in Python math and plot the curve.',
    difficulty: 'Intermediate',
    tags: ['STEM', 'Python', 'Plot'],
    nodes: [
      {
        id: 'note-phys',
        type: 'noteNode',
        position: { x: 60, y: 24 },
        data: {
          kind: 'note',
          title: 'LAB_NOTES.md',
          code: `# Projectile Motion
- Adjust \`v0\` and \`angle_deg\` inside \`sim/kinematics.py\`.
- Equation: \`y(t) = v0 * sin(theta) * t - 0.5 * g * t^2\`
- Launch at \`45\` degrees to maximize horizontal range.`,
        },
      },
      {
        id: 'py-phys',
        type: 'codeNode',
        position: { x: 60, y: 265 },
        data: {
          kind: 'python',
          title: 'sim/kinematics.py',
          code: `import math

v0 = 28.0        # m/s
angle_deg = 45.0 # launch angle
g = 9.81

theta = math.radians(angle_deg)
vx = v0 * math.cos(theta)
vy = v0 * math.sin(theta)
t_flight = 2 * vy / g

steps = 24
points = []
for i in range(steps + 1):
    t = t_flight * (i / steps)
    x = round(vx * t, 2)
    y = round(max(0.0, vy * t - 0.5 * g * t * t), 2)
    points.append({"x": x, "y": y})

max_height = round((vy ** 2) / (2 * g), 2)
total_range = round(vx * t_flight, 2)
print(f"Range: {total_range}m | Max Height: {max_height}m | Flight: {round(t_flight, 2)}s")

result = {
    "v0": v0,
    "angle": angle_deg,
    "maxHeight": max_height,
    "range": total_range,
    "flightTime": round(t_flight, 2),
    "points": points,
}`,
        },
      },
      {
        id: 'vis-phys',
        type: 'codeNode',
        position: { x: 560, y: 265 },
        data: {
          kind: 'visualizer',
          title: 'views/trajectory.view.js',
          code: `if (!input) return null;

return {
  __visual: 'plot',
  title: 'Projectile Trajectory',
  subtitle: input.v0 + ' m/s @ ' + input.angle + ' deg',
  xLabel: 'Distance (m)',
  yLabel: 'Height (m)',
  metrics: [
    { label: 'Max Height', value: input.maxHeight + ' m' },
    { label: 'Range', value: input.range + ' m' },
    { label: 'Flight Time', value: input.flightTime + ' s' },
  ],
  points: input.points,
};`,
        },
      },
    ],
    edges: [{ id: 'e-phys', source: 'py-phys', target: 'vis-phys' }],
  },
  {
    id: 'blank-canvas',
    name: 'Empty Workspace',
    description: 'Start from scratch with a single JS scratchpad file.',
    difficulty: 'Beginner',
    tags: ['Starter'],
    nodes: [
      {
        id: 'js-blank',
        type: 'codeNode',
        position: { x: 160, y: 160 },
        data: {
          kind: 'javascript',
          title: 'src/scratch.js',
          code: `console.log("Draft ready");\nreturn { ready: true, timestamp: new Date().toISOString() };`,
        },
      },
    ],
    edges: [],
  },
];

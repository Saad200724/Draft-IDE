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
    id: 'web-study-app',
    name: 'Interactive Web App (HTML/CSS/JS)',
    description: 'Build a live Student Focus Timer & Task Card with instant bundled Web View preview.',
    difficulty: 'Beginner',
    tags: ['HTML', 'CSS', 'JS', 'Web View'],
    nodes: [
      {
        id: 'html-web-1',
        type: 'codeNode',
        position: { x: 40, y: 60 },
        data: {
          kind: 'html',
          title: 'web/index.html',
          code: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Study Focus Timer</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="shell">
    <span class="badge">DRAFT WEB VIEW</span>
    <h1>Focus Sprint</h1>
    <div id="clock" class="clock">25:00</div>
    <div class="actions">
      <button id="toggleBtn" class="primary" type="button">Start</button>
      <button id="resetBtn" class="ghost" type="button">Reset</button>
    </div>
    <p id="status" class="status">Ready to study.</p>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
        },
      },
      {
        id: 'css-web-1',
        type: 'codeNode',
        position: { x: 540, y: 60 },
        data: {
          kind: 'css',
          title: 'web/styles.css',
          code: `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  background: radial-gradient(circle at top, #172554, #090d16 70%);
  color: #f8fafc;
}
.shell {
  width: min(92vw, 340px);
  padding: 28px 24px;
  border-radius: 16px;
  text-align: center;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.22);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
}
.badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.25);
  padding: 4px 10px;
  border-radius: 999px;
}
h1 { margin: 14px 0 6px; font-size: 20px; font-weight: 600; }
.clock {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 52px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 12px 0 20px;
  color: #ffffff;
}
.actions { display: flex; gap: 10px; justify-content: center; }
button {
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.1s ease, opacity 0.15s ease;
}
button:active { transform: scale(0.97); }
.primary { background: #0d99ff; color: #fff; }
.ghost { background: #1e293b; color: #cbd5e1; border-color: #334155; }
.status { margin: 16px 0 0; font-size: 12px; color: #94a3b8; }`,
        },
      },
      {
        id: 'js-web-1',
        type: 'codeNode',
        position: { x: 1040, y: 60 },
        data: {
          kind: 'javascript',
          title: 'web/app.js',
          code: `let seconds = 25 * 60;
let timer = null;

const clockEl = document.getElementById('clock');
const statusEl = document.getElementById('status');
const toggleBtn = document.getElementById('toggleBtn');
const resetBtn = document.getElementById('resetBtn');

function render() {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  clockEl.textContent = m + ':' + s;
}

toggleBtn.addEventListener('click', () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
    toggleBtn.textContent = 'Resume';
    statusEl.textContent = 'Paused.';
    console.log('Timer paused at', clockEl.textContent);
  } else {
    toggleBtn.textContent = 'Pause';
    statusEl.textContent = 'Deep focus active...';
    console.log('Focus sprint started');
    timer = setInterval(() => {
      if (seconds > 0) {
        seconds -= 1;
        render();
      } else {
        clearInterval(timer);
        timer = null;
        statusEl.textContent = 'Sprint complete!';
      }
    }, 1000);
  }
});

resetBtn.addEventListener('click', () => {
  clearInterval(timer);
  timer = null;
  seconds = 25 * 60;
  toggleBtn.textContent = 'Start';
  statusEl.textContent = 'Ready to study.';
  render();
});

render();
console.log('Study Focus Timer loaded');`,
        },
      },
    ],
    edges: [
      { id: 'e-css-html', source: 'css-web-1', target: 'html-web-1' },
      { id: 'e-js-html', source: 'js-web-1', target: 'html-web-1' },
    ],
  },
  {
    id: 'multi-lang-systems',
    name: 'Systems Lab (C++ / Java / C#)',
    description: 'Compile and run real C++, C, Java, and C# code frames side-by-side.',
    difficulty: 'Intermediate',
    tags: ['C++', 'Java', 'C#'],
    nodes: [
      {
        id: 'note-sys',
        type: 'noteNode',
        position: { x: 40, y: 24 },
        data: {
          kind: 'note',
          title: 'README.md',
          code: `# Multi-Language Systems Lab
- Click **Run** on any frame to compile and execute via \`/api/compile\`.
- Print JSON on the last line of stdout to pass structured data downstream!`,
        },
      },
      {
        id: 'cpp-1',
        type: 'codeNode',
        position: { x: 40, y: 240 },
        data: {
          kind: 'cpp',
          title: 'systems/stats.cpp',
          code: `#include <iostream>
#include <vector>
#include <numeric>
#include <algorithm>

int main() {
    std::vector<int> scores = {88, 92, 95, 84, 91};
    double avg = std::accumulate(scores.begin(), scores.end(), 0.0) / scores.size();
    int peak = *std::max_element(scores.begin(), scores.end());
    std::cout << "C++ GCC 13 | Peak: " << peak << " | Avg: " << avg << std::endl;
    std::cout << "{\\"avg\\":" << avg << ",\\"peak\\":" << peak << ",\\"count\\":" << scores.size() << "}" << std::endl;
    return 0;
}`,
        },
      },
      {
        id: 'java-1',
        type: 'codeNode',
        position: { x: 540, y: 240 },
        data: {
          kind: 'java',
          title: 'systems/Greeter.java',
          code: `public class Greeter {
    public static void main(String[] args) {
        int[] fib = new int[8];
        fib[0] = 0;
        fib[1] = 1;
        for (int i = 2; i < fib.length; i++) {
            fib[i] = fib[i - 1] + fib[i - 2];
        }
        System.out.print("Java 21 Fibonacci: ");
        for (int n : fib) {
            System.out.print(n + " ");
        }
        System.out.println();
    }
}`,
        },
      },
      {
        id: 'cs-1',
        type: 'codeNode',
        position: { x: 1040, y: 240 },
        data: {
          kind: 'csharp',
          title: 'systems/Calculator.cs',
          code: `using System;

public class Calculator {
    public static void Main() {
        int[] values = { 12, 24, 36, 48 };
        int total = 0;
        foreach (var v in values) total += v;
        Console.WriteLine($"C# (Mono 6.12) Total: {total}");
    }
}`,
        },
      },
      {
        id: 'vis-cpp-1',
        type: 'codeNode',
        position: { x: 40, y: 650 },
        data: {
          kind: 'visualizer',
          title: 'views/cpp_stats.view.js',
          code: `if (!input) return null;

const avg = Number(input.avg ?? 0);
const peak = Number(input.peak ?? 0);
const count = Number(input.count ?? 0);

return {
  __visual: 'bar',
  title: 'C++ Score Stats (Live)',
  subtitle: 'Streamed from systems/stats.cpp stdout JSON',
  metrics: [
    { label: 'Average', value: avg.toFixed(1) },
    { label: 'Peak', value: String(peak) },
    { label: 'Count', value: String(count) },
  ],
  bars: [
    { label: 'Average', value: avg, color: '#0d99ff' },
    { label: 'Peak', value: peak, color: '#4ec9b0' },
  ],
};`,
        },
      },
    ],
    edges: [{ id: 'e-cpp-vis', source: 'cpp-1', target: 'vis-cpp-1' }],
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

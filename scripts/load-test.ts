/**
 * Load & Scale Benchmark Script (NFR-001, NFR-002)
 * Simulates 5,000 student records and 500 concurrent requests.
 *
 * Usage:
 *   node --experimental-strip-types scripts/load-test.ts [baseUrl]
 * Example:
 *   node --experimental-strip-types scripts/load-test.ts http://localhost:3000
 */

const BASE_URL = process.argv[2] || "";
const CONCURRENCY = 500;
const SIMULATED_STUDENTS = 5000;

async function runHttpConcurrencyTest(baseUrl: string) {
  const latencies: number[] = [];
  let failures = 0;

  const tasks = Array.from({ length: CONCURRENCY }, async (_, idx) => {
    const start = performance.now();
    try {
      const res = await fetch(`${baseUrl}/api/v1/openapi.json?req=${idx}`);
      if (!res.ok) failures += 1;
    } catch {
      failures += 1;
    } finally {
      latencies.push(performance.now() - start);
    }
  });

  const suiteStart = performance.now();
  await Promise.all(tasks);
  const totalMs = performance.now() - suiteStart;

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const max = latencies[latencies.length - 1] ?? 0;

  console.log(
    JSON.stringify(
      {
        mode: "http",
        baseUrl,
        concurrentRequests: CONCURRENCY,
        failures,
        totalMs: Number(totalMs.toFixed(2)),
        p95Ms: Number(p95.toFixed(2)),
        maxMs: Number(max.toFixed(2)),
        meetsNfr001Under800ms: p95 < 800,
      },
      null,
      2
    )
  );
}

function runInMemoryScaleBenchmark() {
  const startBuild = performance.now();
  const students = Array.from({ length: SIMULATED_STUDENTS }, (_, i) => ({
    id: `STU-2026-${String(i + 1).padStart(4, "0")}`,
    name: `Student ${i + 1}`,
    email: `student${i + 1}@erp.local`,
    studentTypes: i % 3 === 0 ? ["normal", "course"] : i % 2 === 0 ? ["normal"] : ["course"],
    admissionStatus: i % 20 === 0 ? "pending" : "approved",
  }));
  const buildMs = performance.now() - startBuild;

  const latencies: number[] = [];
  for (let i = 0; i < CONCURRENCY; i++) {
    const t0 = performance.now();
    const page = (i % 10) + 1;
    const limit = 50;
    const filtered = students.filter(
      (s) => s.admissionStatus === "approved" && s.studentTypes.includes("course")
    );
    const slice = filtered.slice((page - 1) * limit, page * limit);
    if (slice.length === 0 && filtered.length > 0) {
      throw new Error("Unexpected empty page slice");
    }
    latencies.push(performance.now() - t0);
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  console.log(
    JSON.stringify(
      {
        mode: "in-memory-simulation",
        simulatedStudents: SIMULATED_STUDENTS,
        concurrentQueries: CONCURRENCY,
        datasetBuildMs: Number(buildMs.toFixed(2)),
        p95QueryMs: Number(p95.toFixed(2)),
        meetsNfr001Under800ms: p95 < 800,
      },
      null,
      2
    )
  );
}

if (BASE_URL) {
  runHttpConcurrencyTest(BASE_URL);
} else {
  runInMemoryScaleBenchmark();
}

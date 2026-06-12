"""
Benchmark Router — Endpoints for algorithm performance analysis.
"""

from fastapi import APIRouter, HTTPException
from models.schemas import BenchmarkRequest, BenchmarkResponse
from services.benchmark_service import benchmark_algorithm, AVAILABLE_ALGORITHMS

router = APIRouter()


@router.get("/algorithms")
async def list_algorithms():
    """List all available algorithms for benchmarking."""
    return {"algorithms": AVAILABLE_ALGORITHMS}


@router.post("/run")
async def run_benchmark(request: BenchmarkRequest):
    """Run benchmarks for selected algorithms across input sizes."""
    try:
        all_results = []
        for algo in request.algorithms:
            results = benchmark_algorithm(algo, request.input_sizes, request.iterations)
            all_results.extend(results)

        total_time = sum(r["avg_time_ms"] for r in all_results)

        return BenchmarkResponse(
            results=all_results,
            total_time_ms=round(total_time, 3),
        ).model_dump()

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/compare")
async def compare_algorithms(
    algo1: str,
    algo2: str,
    input_sizes: list[int] = [50, 100, 200, 500, 1000],
):
    """Compare two algorithms head-to-head."""
    try:
        results1 = benchmark_algorithm(algo1, input_sizes)
        results2 = benchmark_algorithm(algo2, input_sizes)

        return {
            "algorithm_1": {"name": algo1, "results": results1},
            "algorithm_2": {"name": algo2, "results": results2},
            "input_sizes": input_sizes,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

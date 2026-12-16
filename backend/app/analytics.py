from collections import Counter, defaultdict
from statistics import mean


def summarize(rows, categories: dict) -> dict:
    predicted = Counter()
    bins = Counter()
    grouped = defaultdict(list)
    days = defaultdict(list)
    corrections = manual = 0
    for row in rows:
        predicted[row.predicted_category] += 1
        grouped[row.predicted_category].append(row)
        days[row.timestamp[:10]].append(row)
        manual += row.manual_review
        corrections += row.corrected_category is not None
        if row.sorting_status == "completed":
            bins[row.destination] += 1
    total = len(rows)
    return {
        "total": total, "automatic": total - manual, "manual": manual,
        "manual_rate": manual / total if total else 0,
        "average_confidence": mean(row.confidence for row in rows) if total else None,
        "average_inference_ms": mean(row.inference_ms for row in rows) if total else None,
        "most_common": predicted.most_common(1)[0][0] if predicted else None,
        "corrections": corrections,
        "categories": [
            {"category": category, "count": predicted[category], "sorted": bins[category],
             "average_confidence": mean(row.confidence for row in grouped[category]) if grouped[category] else None}
            for category in categories
        ],
        "activity": [{"date": date, "count": len(values), "inference_ms": mean(row.inference_ms for row in values)}
                     for date, values in sorted(days.items())],
    }

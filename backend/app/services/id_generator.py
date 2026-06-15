from app.models import Counter


async def generate_id(prefix: str) -> str:
    counter = await Counter.find_one(Counter.name == prefix)
    if not counter:
        counter = Counter(name=prefix, seq=0)
        await counter.insert()
    counter.seq += 1
    await counter.save()
    return f"{prefix}-{counter.seq:03d}"

from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

from app.config import settings
from app.models import Agent, AgentRequest, Airline, Allocation, AuditLog, Counter, FlightBlock, User
from app.models.enums import UserRole
from app.auth.security import hash_password


async def init_db() -> None:
    client = AsyncIOMotorClient(settings.mongodb_url)
    await init_beanie(
        database=client.get_default_database(),
        document_models=[Counter, User, AuditLog, FlightBlock, Airline, Agent, Allocation, AgentRequest],
    )
    await seed_admin_user()


async def migrate_legacy_user_roles() -> None:
    collection = User.get_motor_collection()
    await collection.update_many({"role": "admin"}, {"$set": {"role": UserRole.ADMIN.value}})
    await collection.update_many({"role": "staff"}, {"$set": {"role": UserRole.STAFF.value}})


async def seed_admin_user() -> None:
    await migrate_legacy_user_roles()
    existing = await User.find_one(User.username == settings.admin_username)
    if not existing:
        user = User(
            username=settings.admin_username,
            hashed_password=hash_password(settings.admin_password),
            role=UserRole.ADMIN,
            is_active=True,
            must_change_password=settings.admin_password == "admin123",
        )
        await user.insert()

    for name in ["BLK", "AG", "ALN", "ALO", "REQ"]:
        counter = await Counter.find_one(Counter.name == name)
        if not counter:
            await Counter(name=name, seq=0).insert()

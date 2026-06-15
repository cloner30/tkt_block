from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import get_current_active_user
from app.models import Agent, User
from app.models.enums import AgentStatus, AuditAction, AuditEntityType
from app.schemas import AgentCreate, AgentResponse, AgentUpdate
from app.services.audit_service import diff_changes, log_audit, snapshot_dict
from app.services.id_generator import generate_id

router = APIRouter(prefix="/api/agents", tags=["agents"])


def agent_to_audit_dict(agent: Agent) -> dict:
    return {
        "agent_id": agent.agent_id,
        "agent_name": agent.agent_name,
        "city": agent.city,
        "phone": agent.phone,
        "email": agent.email,
        "commission_rate": agent.commission_rate,
        "status": agent.status,
    }


def to_agent_response(agent: Agent) -> AgentResponse:
    return AgentResponse(
        agent_id=agent.agent_id,
        agent_name=agent.agent_name,
        city=agent.city,
        phone=agent.phone,
        email=agent.email,
        commission_rate=agent.commission_rate,
        status=agent.status,
        created_date=agent.created_date,
    )


@router.post("/add", response_model=AgentResponse, status_code=status.HTTP_201_CREATED)
async def add_agent(
    body: AgentCreate,
    current_user: User = Depends(get_current_active_user),
):
    agent_id = await generate_id("AG")
    agent = Agent(agent_id=agent_id, **body.model_dump())
    await agent.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.AGENT,
        agent.agent_id,
        f"Created agent {agent.agent_id} ({agent.agent_name})",
        changes={"snapshot": snapshot_dict(agent_to_audit_dict(agent))},
    )
    return to_agent_response(agent)


@router.get("/list", response_model=list[AgentResponse])
async def list_agents(_: User = Depends(get_current_active_user)):
    agents = await Agent.find_all().sort("+agent_name").to_list()
    return [to_agent_response(a) for a in agents]


@router.get("/city/{city}", response_model=list[AgentResponse])
async def list_agents_by_city(city: str, _: User = Depends(get_current_active_user)):
    agents = await Agent.find(Agent.city == city).sort("+agent_name").to_list()
    return [to_agent_response(a) for a in agents]


@router.get("/{agent_id}", response_model=AgentResponse)
async def get_agent(agent_id: str, _: User = Depends(get_current_active_user)):
    agent = await Agent.find_one(Agent.agent_id == agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    return to_agent_response(agent)


@router.put("/{agent_id}/update", response_model=AgentResponse)
async def update_agent(
    agent_id: str,
    body: AgentUpdate,
    current_user: User = Depends(get_current_active_user),
):
    agent = await Agent.find_one(Agent.agent_id == agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    old_state = agent_to_audit_dict(agent)
    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(agent, key, value)
    await agent.save()
    changes = diff_changes(old_state, agent_to_audit_dict(agent))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.AGENT,
            agent.agent_id,
            f"Updated agent {agent.agent_id} ({agent.agent_name})",
            changes=changes,
        )
    return to_agent_response(agent)


@router.delete("/{agent_id}")
async def delete_agent(
    agent_id: str,
    current_user: User = Depends(get_current_active_user),
):
    agent = await Agent.find_one(Agent.agent_id == agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    agent.status = AgentStatus.INACTIVE
    await agent.save()
    await log_audit(
        current_user,
        AuditAction.DELETE,
        AuditEntityType.AGENT,
        agent.agent_id,
        f"Deactivated agent {agent.agent_id} ({agent.agent_name})",
        changes={"snapshot": snapshot_dict(agent_to_audit_dict(agent))},
    )
    return {"message": "Agent deactivated", "agent_id": agent_id}

# Metis: 1:1 Functional Recreation Design Specification

**Date**: 2026-04-22
**Status**: Draft
**Project Name**: Metis
**Goal**: A 1:1 functional recreation of "The Forge" AI agent platform with a modernized UI/Frontend.

---

## 1. System Architecture (The "Carbon Copy")
Metis adheres to the exact distributed architecture of The Forge to ensure behavioral parity.

### 1.1 Core Stack
- **Backend Framework**: Node.js + Fastify (v4+), native ESM, TypeScript.
- **Task Orchestration**: BullMQ + Redis for long-running agent reasoning loops.
- **Persistence**: Supabase (PostgreSQL + pgvector).
- **Security**: AES-256 encryption for project secrets via a dedicated `SecretsService`.

### 1.2 Execution Sidecars
To support identical `CODE_STEP` functionality, Metis maintains:
- **Deno Executor**: For sandboxed TypeScript/JavaScript execution.
- **Python Executor**: A FastAPI-based sidecar for sandboxed Python execution.

---

## 2. Data Architecture
The data model follows a strict multi-tenant hierarchy.

### 2.1 Multi-Tenancy
- **Organizations**: Root tenant for user/billing isolation.
- **Projects**: Execution containers within an Org.
- **Project Secrets**: Encrypted storage for LLM API keys (OpenRouter, OpenAI).

### 2.2 Core Logic Tables
- **Agents**: Instructions, model params, memory config, and output schemas.
- **Tools**: JSON-defined multi-step execution pipelines.
- **Conversations/Messages**: High-performance storage for chat history.
- **Knowledge Bases**: Vector-indexed document storage (`kb_documents`, `kb_chunks`).

---

## 3. The "Deep Brain" (Orchestrator)
The Orchestrator is the heart of Metis, implementing the "Think-Act-Observe" reasoning loop.

### 3.1 3-Tier Memory Management
1. **Verbatim (Tier 1)**: Raw messages since last compaction.
2. **Rolling Summary (Tier 2)**: LLM-generated summary of chat history, updated every `compaction_threshold` messages.
3. **Semantic Memory (Tier 3)**: LLM-extracted facts stored as vectors in the conversation's private KB for long-term recall via RAG.

### 3.2 The Reasoning Cycle
1. **Pre-processing**: System prompt interpolation and Tier 2/3 context injection.
2. **Auto-Execution**: Run `auto_execute` tools before LLM interaction.
3. **Reasoning Loop**: 
   - Call LLM with tool definitions.
   - Handle Tool Calls via `ToolRunner`.
   - Track duration and token costs per step.
   - Loop until terminal answer or `max_iterations`.
4. **Validation**: Post-execution schema validation with self-correction prompt logic.

---

## 4. Tool Pipeline Engine
Metis handles complex logic via the `ToolRunner`.

### 4.1 UI Integration (xyflow)
While the frontend will use **xyflow** to represent tools as Directed Acyclic Graphs (DAGs), the backend engine must maintain a compatible execution logic:
- **Context passing**: Data flows via `{{steps.name.field}}` interpolation.
- **Supported Steps**: `LLM_STEP`, `API_STEP`, `CODE_STEP`, `KB_STEP`, `MCP_STEP`, `TRANSFORM_STEP`, `LOOP_STEP`, `CONDITION_STEP`.

---

## 5. Protocols & External Interfaces
Metis provides high interoperability via three primary layers:
1. **Management REST API**: Standard CRUD for platform configuration.
2. **OpenAI-Compatible Chat API**: `/api/v1/chat/completions` for drop-in replacement support.
3. **MCP Server**: Built-in Model Context Protocol support to expose Metis tools to external agents.

---

## 6. Implementation Strategy
- **Step 1**: Initialize Supabase schema using existing migrations.
- **Step 2**: Implement core modules (Orchestrator, Memory, ToolRunner).
- **Step 3**: Deploy Deno and Python sidecars.
- **Step 4**: Integrate BullMQ workers for background reasoning.
- **Step 5**: Build the xyflow-based frontend to interface with the core API.

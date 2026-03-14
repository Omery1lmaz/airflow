# Testing Guide

We maintain strict test coverage to guarantee determinism in the orchestration layer and data safety in the CRM module.

## Test Philosophy
1. **Determinism over Flakiness**: Side-effects must be stubbed or carefully tracked.
2. **Role Verification**: All endpoints must explicitly assert behavior for Unauthorized, Viewer, Operator, and Admin roles.
3. **Cascading State**: Workflow test suites must validate downstream graph resolution for failures, cancellations, and restarts.

## Running Tests

Refer to the [RUNBOOK](../RUNBOOK.md) for full commands. Common commands:
```bash
make test-orchestrator  # Run Workflow engine test suite
make test-crm           # Run CRM and Tenancy test suite
```

## Structure
- `backend/orchestrator/` contains `test_*.py` files grouping tests logically (e.g., `test_integration.py` for API flow, standard Django test cases for unit logic).
- `backend/crm/` contains scoped tests validating RBAC and data validation.

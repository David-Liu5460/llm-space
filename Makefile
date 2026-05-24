.PHONY: help install dev backend frontend build clean

UV ?= uv

help:
	@echo "make install   - install backend + frontend deps"
	@echo "make dev       - run backend and frontend concurrently (needs tmux/iterm split manually)"
	@echo "make backend   - run backend only (port 8000)"
	@echo "make frontend  - run frontend only (port 3000)"
	@echo "make build     - production build of frontend"

install:
	cd backend && $(UV) sync
	cd frontend && pnpm install

backend:
	cd backend && $(UV) run uvicorn app.main:app --reload --port 8000

frontend:
	cd frontend && pnpm dev

build:
	cd frontend && pnpm build

clean:
	rm -rf backend/.venv frontend/node_modules frontend/.next

FROM python:3.12-slim
WORKDIR /app
COPY engines/story-engine/pyproject.toml engines/story-engine/README.md ./
COPY engines/story-engine/src ./src
RUN pip install --no-cache-dir .
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "zoula_engine.main:app", "--host", "0.0.0.0", "--port", "8000"]

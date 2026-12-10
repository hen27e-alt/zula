FROM python:3.12-slim
WORKDIR /app
COPY packages/comfyui-adapter ./packages/comfyui-adapter
COPY engines/image-engine/src/server.py ./server.py
RUN pip install --no-cache-dir fastapi uvicorn pydantic && pip install --no-cache-dir ./packages/comfyui-adapter
ENV PYTHONUNBUFFERED=1 ENGINE_HOST=0.0.0.0 IMAGE_ENGINE_PORT=8001
EXPOSE 8001
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]

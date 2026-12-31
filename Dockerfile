FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/* && useradd -u 10001 -m reviewer
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
COPY dist ./dist
COPY reports/model.json ./reports/model.json
RUN mkdir -p data && chown reviewer data
USER reviewer
EXPOSE 8040
CMD ["python","-m","uvicorn","backend.app:app","--host","0.0.0.0","--port","8040"]

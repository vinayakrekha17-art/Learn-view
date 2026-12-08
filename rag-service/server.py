import uvicorn


if __name__ == "__main__":
    uvicorn.run("src.rag.app:app", host="127.0.0.1", port=8000, reload=True)

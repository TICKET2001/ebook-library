class AppError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "请求的接口不存在。",
      },
    });
  }
  return res.status(404).send("Not found");
}

function errorHandler(error, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  let status = Number.isInteger(error.status) ? error.status : 500;
  if (error.name === "MulterError") {
    status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
  }
  if (status >= 500) {
    console.error(`[${new Date().toISOString()}]`, error);
  }

  const payload = {
    error: {
      code:
        error.code ||
        (status === 413 ? "FILE_TOO_LARGE" : status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"),
      message:
        error.name === "MulterError"
          ? error.code === "LIMIT_FILE_SIZE"
            ? "电子书文件超过允许的上传大小。"
            : `文件上传失败：${error.message}`
          :
        status >= 500 && process.env.NODE_ENV === "production"
          ? "服务器处理请求时发生错误。"
          : error.message || "请求处理失败。",
    },
  };
  if (error.details) payload.error.details = error.details;
  res.status(status).json(payload);
}

module.exports = {
  AppError,
  asyncHandler,
  notFoundHandler,
  errorHandler,
};

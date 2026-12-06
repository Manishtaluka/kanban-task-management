/*
  Warnings:

  - A unique constraint covering the columns `[workspaceId,status,order]` on the table `Task` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Task_workspaceId_status_order_key" ON "Task"("workspaceId", "status", "order");

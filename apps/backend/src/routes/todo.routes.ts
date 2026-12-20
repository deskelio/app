import { Router } from 'express'

import { authorize } from '../middlewares/authorize.middleware'
import { validateBody } from '../middlewares/validate.middleware'

import { createTodoSchema, duplicateTodoDateSchema, updateTodoSchema, todoScopeSchema, reorderTodoSchema } from '../validators/todo.schema'
import { TodoController } from '../controllers/todo.controller'
import { TodoPolicy } from '../policies/todo.policy'

const router = Router({ mergeParams: true });

router.get('/', authorize(TodoPolicy.list, (req) => req.params.userId), TodoController.list);
router.get('/today', authorize(TodoPolicy.list, (req) => req.params.userId), TodoController.today);
router.get('/count', authorize(TodoPolicy.list, (req) => req.params.userId), TodoController.count);
router.delete('/', [authorize(TodoPolicy.delete, (req) => req.params.userId), validateBody(todoScopeSchema)], TodoController.removeScope);
router.post('/', [authorize(TodoPolicy.create, (req) => req.params.userId), validateBody(createTodoSchema)], TodoController.create);
router.post('/duplicate-date', [authorize(TodoPolicy.create, (req) => req.params.userId), validateBody(duplicateTodoDateSchema)], TodoController.duplicateDate);
router.patch('/order', [authorize(TodoPolicy.update, (req) => req.params.userId), validateBody(reorderTodoSchema)], TodoController.reorder);
router.patch('/:todoId', [authorize(TodoPolicy.update, (req) => req.params.userId), validateBody(updateTodoSchema)], TodoController.update);
router.delete('/:todoId', authorize(TodoPolicy.delete, (req) => req.params.userId), TodoController.remove);

export default router;

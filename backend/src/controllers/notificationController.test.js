jest.mock('../models/Notification');

const Notification = require('../models/Notification');
const {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearReadNotifications,
} = require('./notificationController');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

const createFindQuery = (result) => {
  const query = {
    sort: jest.fn(),
    skip: jest.fn(),
    limit: jest.fn(),
    lean: jest.fn(),
  };
  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.lean.mockResolvedValue(result);
  return query;
};

describe('notification controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns paginated notifications and unread count scoped to the signed-in user', async () => {
    const userId = '507f191e810c19729de860eb';
    const facilityId = '507f191e810c19729de860ea';
    const notifications = [{ _id: 'notification-id', message: 'A new medical alert.' }];
    Notification.countDocuments
      .mockResolvedValueOnce(14)
      .mockResolvedValueOnce(7);
    Notification.find.mockReturnValue(createFindQuery(notifications));
    const res = createResponse();

    await getMyNotifications({
      user: { _id: userId, role: 'nurse', facilityId },
      query: { page: '2', limit: '10', isRead: 'false' },
    }, res, jest.fn());

    expect(Notification.find).toHaveBeenCalledWith({
      recipient: userId,
      isRead: false,
    });
    expect(Notification.countDocuments).toHaveBeenNthCalledWith(2, {
      recipient: userId,
      isRead: false,
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      total: 14,
      unreadCount: 7,
      page: 2,
      notifications,
    }));
  });

  it('rejects invalid pagination instead of querying an unbounded page', async () => {
    const res = createResponse();

    await getMyNotifications({
      user: { _id: 'user-id', role: 'nurse' },
      query: { limit: '1000' },
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Notification.find).not.toHaveBeenCalled();
  });

  it('allows the recipient to toggle read state without changing the owner scope', async () => {
    const userId = '507f191e810c19729de860eb';
    const facilityId = '507f191e810c19729de860ea';
    Notification.findOneAndUpdate.mockResolvedValue({ _id: '507f191e810c19729de860ec', isRead: false });
    const res = createResponse();

    await markAsRead({
      params: { id: '507f191e810c19729de860ec' },
      body: { isRead: false },
      user: { _id: userId, role: 'nurse', facilityId },
    }, res, jest.fn());

    expect(Notification.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: '507f191e810c19729de860ec', recipient: userId },
      { $set: { isRead: false } },
      { new: true }
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  it('only clears read notifications belonging to the current recipient', async () => {
    const userId = '507f191e810c19729de860eb';
    const facilityId = '507f191e810c19729de860ea';
    Notification.deleteMany.mockResolvedValue({ deletedCount: 3 });
    const res = createResponse();

    await clearReadNotifications({
      user: { _id: userId, role: 'nurse', facilityId },
      query: {},
    }, res, jest.fn());

    expect(Notification.deleteMany).toHaveBeenCalledWith({
      recipient: userId,
      isRead: true,
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deletedCount: 3 }));
  });

  it('does not delete another user’s notification', async () => {
    const userId = '507f191e810c19729de860eb';
    const facilityId = '507f191e810c19729de860ea';
    Notification.findOneAndDelete.mockResolvedValue(null);
    const res = createResponse();

    await deleteNotification({
      params: { id: '507f191e810c19729de860ec' },
      user: { _id: userId, role: 'nurse', facilityId },
    }, res, jest.fn());

    expect(Notification.findOneAndDelete).toHaveBeenCalledWith({
      _id: '507f191e810c19729de860ec',
      recipient: userId,
    });
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('marks only the current user’s unread notifications as read', async () => {
    const userId = '507f191e810c19729de860eb';
    const facilityId = '507f191e810c19729de860ea';
    Notification.updateMany.mockResolvedValue({ modifiedCount: 2 });
    const res = createResponse();

    await markAllAsRead({
      user: { _id: userId, role: 'nurse', facilityId },
      query: {},
    }, res, jest.fn());

    expect(Notification.updateMany).toHaveBeenCalledWith(
      { recipient: userId, isRead: false },
      { $set: { isRead: true } }
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ modifiedCount: 2 }));
  });
});

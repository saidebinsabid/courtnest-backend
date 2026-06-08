const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// GET /api/admin-stats (Admin only) — identity comes from the verified session,
// never from a client-supplied query param, so stats can't be read anonymously.
const getAdminStats = asyncHandler(async (req, res) => {
  const email = req.decoded.email;
  const db = getDB();

  const admin = email ? await db.collection("users").findOne({ email }) : null;

  const totalUsers = await db.collection("users").countDocuments();
  const totalMembers = await db.collection("users").countDocuments({ role: "member" });
  const totalCourts = await db.collection("courts").countDocuments();

  // Last 6 months scaffold for the chart.
  const chartData = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    chartData.push({
      month: MONTHS[d.getMonth()],
      year: d.getFullYear(),
      monthIndex: d.getMonth(),
      sales: 0,
      registrations: 0,
      bookedSlots: 0,
    });
  }

  const allUsers = await db.collection("users").find().toArray();
  allUsers.forEach((user) => {
    const regDate = user.registered_at
      ? new Date(user.registered_at)
      : user.registerd_at
      ? new Date(user.registerd_at)
      : null;
    if (regDate && !isNaN(regDate.getTime())) {
      const pt = chartData.find(
        (p) => p.monthIndex === regDate.getMonth() && p.year === regDate.getFullYear()
      );
      if (pt) pt.registrations += 1;
    }
  });

  const allBookings = await db.collection("bookings").find().toArray();
  allBookings.forEach((booking) => {
    const bookingDate = booking.paidAt
      ? new Date(booking.paidAt)
      : booking.created_at
      ? new Date(booking.created_at)
      : null;
    if (bookingDate && !isNaN(bookingDate.getTime())) {
      const pt = chartData.find(
        (p) => p.monthIndex === bookingDate.getMonth() && p.year === bookingDate.getFullYear()
      );
      if (pt) {
        if (booking.paid && booking.paymentAmount) pt.sales += booking.paymentAmount;
        if (Array.isArray(booking.slots)) pt.bookedSlots += booking.slots.length;
      }
    }
  });

  const cleanedChartData = chartData.map((pt) => ({
    name: pt.month,
    Sales: parseFloat(pt.sales.toFixed(2)),
    Registrations: pt.registrations,
    "Booked Slots": pt.bookedSlots,
  }));

  return res.json({
    name: admin?.name,
    email: admin?.email,
    photoURL: admin?.photoURL,
    registerd_at: admin?.registered_at || admin?.registerd_at || new Date(),
    totalUsers,
    totalMembers,
    totalCourts,
    chartData: cleanedChartData,
  });
});

module.exports = { getAdminStats };

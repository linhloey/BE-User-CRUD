require("dotenv").config({ quiet: true });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const app = express();
// Middleware
app.use(cors());
app.use(express.json());
// Kết nối MongoDB với username là MSSV, password là MSSV, dbname là it4409
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB Error:", err));
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("Server running on http://localhost:3001");
});
// TODO: Tạo Schema
const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Tên không được để trống"],
    minlength: [2, "Tên phải có ít nhất 2 ký tự"],
  },
  age: {
    type: Number,
    required: [true, "Tuổi không được để trống"],
    min: [0, "Tuổi phải >= 0"],
  },
  email: {
    type: String,
    required: [true, "Email không được để trống"],
    match: [/^\S+@\S+\.\S+$/, "Email không hợp lệ"],
  },
  address: {
    type: String,
  },
});
const User = mongoose.model("User", UserSchema);

// TODO: Implement API endpoints
app.get("/api/users", async (req, res) => {
  try {
    // Lấy query params
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 5;

    page = page < 1 ? 1 : page;
    limit = limit < 1 ? 1 : limit;
    limit = limit > 100 ? 100 : limit;

    const search = req.query.search || "";
    // Tạo query filter cho search
    const filter = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { address: { $regex: search, $options: "i" } },
          ],
        }
      : {};
    // Sử dụng Promise.all để query song song
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);
    // Trả về response
    res.json({
      page,
      limit,
      total,
      totalPages,
      data: users,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    let { name, age, email, address } = req.body;

    // Chuẩn hóa
    name = name?.trim();
    email = email?.trim().toLowerCase();
    age = parseInt(age);
    address = address?.trim() || "";

    if (!name || !email || isNaN(age)) {
      return res.status(400).json({ error: "Dữ liệu không hợp lệ" });
    }

    // Kiểm tra email duy nhất
    const exist = await User.findOne({ email });
    if (exist) return res.status(400).json({ error: "Email đã tồn tại" });

    // Tạo user mới
    const newUser = await User.create({ name, age, email, address });
    res.status(201).json({
      message: "Tạo người dùng thành công",
      data: newUser,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ error: "ID không hợp lệ" });

    const updates = {};
    const allowedFields = ["name", "age", "email", "address"];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === "name" || field === "email" || field === "address")
          updates[field] = req.body[field].trim();
        else updates[field] = req.body[field];
      }
    });

    // Nếu email có thay đổi, kiểm tra duy nhất
    if (updates.email) {
      updates.email = updates.email.toLowerCase();
      const exist = await User.findOne({
        email: updates.email,
        _id: { $ne: id },
      });
      if (exist) return res.status(400).json({ error: "Email đã tồn tại" });
    }
    const updatedUser = await User.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!updatedUser)
      return res.status(404).json({ error: "Không tìm thấy người dùng" });

    res.json({ message: "Cập nhật người dùng thành công", data: updatedUser });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ error: "ID không hợp lệ" });

    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    }
    res.json({ message: "Xóa người dùng thành công" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Start server
app.listen(3001, () => {
  console.log("Server running on http://localhost:3001");
});

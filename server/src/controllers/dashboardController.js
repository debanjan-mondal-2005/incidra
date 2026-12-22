import { getDashboardStats } from "../services/dashboardService.js";

export const getDashboardStatsHandler = async (req, res) => {
    const stats = await getDashboardStats(req.user, req.query);

    res.status(200).json({
        success: true,
        data: stats
    });
};
